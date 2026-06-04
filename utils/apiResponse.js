// utils/apiResponse.js
// Centralized API response formatters
// Ensures every endpoint returns a consistent JSON structure

/**
 * Send a success response
 * @param {Object} res       - Express response object
 * @param {*}      data      - Payload to send to client
 * @param {string} message   - Human-readable success message
 * @param {number} statusCode - HTTP status code (default 200)
 */
const sendSuccess = (res, data, message = 'Success', statusCode = 200) => {
  res.status(statusCode).json({
    success: true,
    message,
    data,
  });
};

/**
 * Send an error response
 * @param {Object} res        - Express response object
 * @param {string} message    - Error message for the client
 * @param {number} statusCode - HTTP status code (default 500)
 * @param {*}      errors     - Optional validation errors array
 */
const sendError = (res, message = 'Internal Server Error', statusCode = 500, errors = null) => {
  const response = {
    success: false,
    message,
  };

  if (errors) response.errors = errors;

  res.status(statusCode).json(response);
};

module.exports = { sendSuccess, sendError };
