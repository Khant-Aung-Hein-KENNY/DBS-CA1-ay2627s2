const reviewModel = require('../models/reviewsModel');

module.exports.createReview = async function createReview(req, res) {
    try {
        const memberId = req.user.member_id || req.user.id;
        const { productId, rating, reviewText } = req.body;

        await reviewModel.createReview(memberId, productId, rating, reviewText);
        return res.status(201).json({ message: 'Review created successfully.' });
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }
};

module.exports.getReviews = async function getReviews(req, res) {
    try {
        const memberId = req.user.member_id || req.user.id;
        const reviews = await reviewModel.getReviews(memberId);
        return res.status(200).json({ reviews });
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }
};

module.exports.getProductReviews = async function getProductReviews(req, res) {
    try {
        const { productId } = req.params;
        const reviews = await reviewModel.getProductReviews(productId);
        return res.status(200).json({ reviews });
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }
};

module.exports.updateReview = async function updateReview(req, res) {
    try {
        const memberId = req.user.member_id || req.user.id;
        const { reviewId, rating, reviewText } = req.body;

        await reviewModel.updateReview(reviewId, memberId, rating, reviewText);
        return res.status(200).json({ message: 'Review updated successfully.' });
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }
};

module.exports.deleteReview = async function deleteReview(req, res) {
    try {
        const memberId = req.user.member_id || req.user.id;
        const { reviewId } = req.body;

        await reviewModel.deleteReview(reviewId, memberId);
        return res.status(200).json({ message: 'Review deleted successfully.' });
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }
};