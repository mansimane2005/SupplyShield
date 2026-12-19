import * as purchaseOrderService from '../services/purchaseOrderService.js';
import { triggerAlertEvaluation } from '../services/alertService.js';

export const getPurchaseOrders = async (req, res, next) => {
  try {
    const { page, limit, status, search } = req.query;
    const result = await purchaseOrderService.listPurchaseOrders({
      page,
      limit,
      status,
      search,
    });

    res.status(200).json({
      success: true,
      data: result.orders,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getPurchaseOrder = async (req, res, next) => {
  try {
    const order = await purchaseOrderService.getPurchaseOrderById(req.params.id);

    res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

export const createPurchaseOrder = async (req, res, next) => {
  try {
    const order = await purchaseOrderService.createPurchaseOrder(req.body);
    triggerAlertEvaluation();

    res.status(201).json({
      success: true,
      message: 'Purchase order created successfully.',
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

export const updatePurchaseOrderStatus = async (req, res, next) => {
  try {
    const order = await purchaseOrderService.updatePurchaseOrderStatus(
      req.params.id,
      req.body
    );
    triggerAlertEvaluation();

    res.status(200).json({
      success: true,
      message: `Purchase order status updated to ${order.status}.`,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};
