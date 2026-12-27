/** Errors that describe a caller mistake (HTTP 4xx) in the business API. */
export class BusinessError extends Error {
    code;
    statusCode;
    constructor(code, message, statusCode = 400) {
        super(message);
        this.name = 'BusinessError';
        this.code = code;
        this.statusCode = statusCode;
    }
}
