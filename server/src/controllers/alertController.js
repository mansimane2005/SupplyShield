import * as alertService from '../services/alertService.js';

export const getAlerts = async (req, res, next) => {
  try {
    const {
      page,
      limit,
      severity,
      alertType,
      isRead,
      search,
      includeDismissed,
    } = req.query;

    const result = await alertService.listAlerts({
      page,
      limit,
      severity,
      alertType,
      isRead,
      search,
      includeDismissed,
    });

    res.status(200).json({
      success: true,
      data: result.alerts,
      unreadCount: result.unreadCount,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getAlertSummary = async (_req, res, next) => {
  try {
    const summary = await alertService.getAlertSummary();

    res.status(200).json({
      success: true,
      data: summary,
    });
  } catch (error) {
    next(error);
  }
};

export const evaluateAlerts = async (_req, res, next) => {
  try {
    const result = await alertService.evaluateAlerts();

    res.status(200).json({
      success: true,
      message: 'Alert evaluation completed.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getAlert = async (req, res, next) => {
  try {
    const alert = await alertService.getAlertById(req.params.id);

    res.status(200).json({
      success: true,
      data: alert,
    });
  } catch (error) {
    next(error);
  }
};

export const markAlertRead = async (req, res, next) => {
  try {
    const alert = await alertService.markAlertAsRead(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Alert marked as read.',
      data: alert,
    });
  } catch (error) {
    next(error);
  }
};

export const dismissAlert = async (req, res, next) => {
  try {
    const alert = await alertService.dismissAlert(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Alert dismissed.',
      data: alert,
    });
  } catch (error) {
    next(error);
  }
};

export const markAllRead = async (_req, res, next) => {
  try {
    const result = await alertService.markAllAlertsAsRead();

    res.status(200).json({
      success: true,
      message: `Marked ${result.modifiedCount} alert(s) as read.`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
