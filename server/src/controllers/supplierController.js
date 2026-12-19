import * as supplierService from '../services/supplierService.js';
import { triggerAlertEvaluation } from '../services/alertService.js';

export const getSuppliers = async (req, res, next) => {
  try {
    const {
      page,
      limit,
      search,
      category,
      reliabilityTier,
      sortBy,
      sortOrder,
    } = req.query;

    const result = await supplierService.listSuppliers({
      page,
      limit,
      search,
      category,
      reliabilityTier,
      sortBy,
      sortOrder,
    });

    res.status(200).json({
      success: true,
      data: result.suppliers,
      pagination: result.pagination,
      meta: {
        categories: result.categories,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getSupplier = async (req, res, next) => {
  try {
    const supplier = await supplierService.getSupplierById(req.params.id);

    res.status(200).json({
      success: true,
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
};

export const createSupplier = async (req, res, next) => {
  try {
    const supplier = await supplierService.createSupplier(req.body);
    triggerAlertEvaluation();

    res.status(201).json({
      success: true,
      message: 'Supplier created successfully.',
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
};

export const updateSupplier = async (req, res, next) => {
  try {
    const supplier = await supplierService.updateSupplier(req.params.id, req.body);
    triggerAlertEvaluation();

    res.status(200).json({
      success: true,
      message: 'Supplier updated successfully.',
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteSupplier = async (req, res, next) => {
  try {
    const supplier = await supplierService.deleteSupplier(req.params.id);
    triggerAlertEvaluation();

    res.status(200).json({
      success: true,
      message: 'Supplier deleted successfully.',
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
};
