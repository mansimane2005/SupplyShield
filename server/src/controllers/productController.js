import * as productService from '../services/productService.js';
import { triggerAlertEvaluation } from '../services/alertService.js';

export const getProducts = async (req, res, next) => {
  try {
    const { page, limit, search, category, sortBy, sortOrder } = req.query;
    const result = await productService.listProducts({
      page,
      limit,
      search,
      category,
      sortBy,
      sortOrder,
    });

    res.status(200).json({
      success: true,
      data: result.products,
      pagination: result.pagination,
      meta: {
        categories: result.categories,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getProduct = async (req, res, next) => {
  try {
    const product = await productService.getProductById(req.params.id);

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const createProduct = async (req, res, next) => {
  try {
    const product = await productService.createProduct(req.body);
    triggerAlertEvaluation();

    res.status(201).json({
      success: true,
      message: 'Product created successfully.',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProduct = async (req, res, next) => {
  try {
    const product = await productService.updateProduct(req.params.id, req.body);
    triggerAlertEvaluation();

    res.status(200).json({
      success: true,
      message: 'Product updated successfully.',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteProduct = async (req, res, next) => {
  try {
    const product = await productService.deleteProduct(req.params.id);
    triggerAlertEvaluation();

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully.',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};
