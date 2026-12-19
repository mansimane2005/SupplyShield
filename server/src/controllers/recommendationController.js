import * as recommendationService from '../services/recommendationService.js';

export const getRecommendations = async (req, res, next) => {
  try {
    const { page, limit, search, riskLevel, sortBy, sortOrder } = req.query;
    const result = await recommendationService.listRecommendations({
      page,
      limit,
      search,
      riskLevel,
      sortBy,
      sortOrder,
    });

    res.status(200).json({
      success: true,
      data: result.recommendations,
      summary: result.summary,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getRecommendationByProductId = async (req, res, next) => {
  try {
    const recommendation = await recommendationService.getRecommendationByProductId(
      req.params.productId
    );

    res.status(200).json({
      success: true,
      data: recommendation,
    });
  } catch (error) {
    next(error);
  }
};
