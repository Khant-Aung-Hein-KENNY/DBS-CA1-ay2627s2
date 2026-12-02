const pool = require('../config/database');

module.exports.createReview = async function createReview(memberId, productId, rating, reviewText) {
    const sql = 'CALL create_review($1, $2, $3, $4)';
    await pool.query(sql, [memberId, productId, rating, reviewText]);
};