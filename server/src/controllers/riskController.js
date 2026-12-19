import * as riskService from '../services/riskService.js';

export const getRisks = async (req, res, next) => {
  try {
    const { riskLevel, search } = req.query;
    const data = await riskService.getAllProductRisks({ riskLevel, search });

    res.status(200).json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const getRiskSummary = async (_req, res, next) => {
  try {
    const summary = await riskService.getRiskSummary();

    res.status(200).json({
      success: true,
      data: summary,
    });
  } catch (error) {
    next(error);
  }
};

export const getProductRisk = async (req, res, next) => {
  try {
    const analysis = await riskService.getProductRiskById(req.params.productId);

    res.status(200).json({
      success: true,
      data: analysis,
    });
  } catch (error) {
    next(error);
  }
};
