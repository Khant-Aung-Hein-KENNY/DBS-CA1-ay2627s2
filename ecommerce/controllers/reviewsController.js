const reviewModel = require('../models/reviewModel');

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