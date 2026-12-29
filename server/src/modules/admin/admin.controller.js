import Business from '../../models/business.model.js';
import User from '../../models/user.model.js';
import AuditEvent from '../../models/auditEvent.model.js';
import Account from '../../models/account.model.js';

export async function listAllBusinesses(req, res) {
  try {
    const businesses = await Business.find()
      .populate('ownerId', 'name email status')
      .sort({ createdAt: -1 })
      .lean();

    const enriched = await Promise.all(
      businesses.map(async (b) => {
        const staffCount = await User.countDocuments({ businessId: b._id, role: 'STAFF' });
        const accountCount = await Account.countDocuments({ businessId: b._id });
        return {
          ...b,
          staffCount,
          accountCount,
        };
      })
    );

    return res.json({ success: true, businesses: enriched });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

export async function toggleBusinessStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['ACTIVE', 'SUSPENDED'].includes(status)) {
      return res.status(422).json({ success: false, code: 'VALIDATION_ERROR', error: 'Status must be ACTIVE or SUSPENDED.' });
    }

    const business = await Business.findById(id);
    if (!business) {
      return res.status(404).json({ success: false, code: 'NOT_FOUND', error: 'Business not found.' });
    }

    const prevStatus = business.status;
    business.status = status;
    await business.save();

    // Also update owner and staff status accordingly
    await User.updateMany({ businessId: business._id }, { status });

    await AuditEvent.create({
      businessId: business._id,
      actorId: req.ctx.userId,
      action: 'BUSINESS_STATUS_CHANGED',
      entityType: 'Business',
      entityId: business._id,
      before: { status: prevStatus },
      after: { status },
      notes: `Platform admin ${req.ctx.name} changed business status to ${status}`,
    });

    return res.json({ success: true, business });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}

export async function getAuditEvents(req, res) {
  try {
    const { businessId, action, page = 1, limit = 50 } = req.query;
    const filter = {};

    // If caller is OWNER/STAFF, restrict to their own business; if ADMIN, can view all or filter by business
    if (req.ctx.role !== 'ADMIN') {
      filter.businessId = req.ctx.businessId;
    } else if (businessId) {
      filter.businessId = businessId;
    }

    if (action) {
      filter.action = action;
    }

    const p = Math.max(1, parseInt(page, 10));
    const l = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const skip = (p - 1) * l;

    const [events, total] = await Promise.all([
      AuditEvent.find(filter)
        .populate('actorId', 'name email role')
        .populate('businessId', 'name')
        .sort({ at: -1 })
        .skip(skip)
        .limit(l)
        .lean(),
      AuditEvent.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      events,
      pagination: {
        page: p,
        limit: l,
        total,
        totalPages: Math.ceil(total / l),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, code: 'SERVER_ERROR', error: err.message });
  }
}
