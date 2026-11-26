
const { sendError } = require("../../utils/response.utils.js");
const { STATUS } = require("../../utils/constants.utils.js");

const validate = (schema) => {
  return (req, res, next) => {
    // Handle missing request body
    const body = req.body || {};

    // Validate request body
    const { error, value } = schema.validate(body, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    // Return validation errors
    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join("."),
        message: detail.message.replace(/"/g, ""),
      }));

      return sendError(
        res,
        STATUS.BAD_REQUEST,
        errors[0].message,
        { errors }
      );
    }

    // Replace request body with validated data
    req.body = value;

    next();
  };
};

module.exports = validate;
