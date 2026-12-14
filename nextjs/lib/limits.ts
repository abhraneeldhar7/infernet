// single source of truth for input length limits, mirrored in fastapi/utils/limits.py

export const USER_NAME_MIN = 2;
export const USER_NAME_MAX = 160;
export const USER_EMAIL_MAX = 320;

export const WORKSPACE_NAME_MIN = 2;
export const WORKSPACE_NAME_MAX = 80;

export const CARD_NAME_MIN = 2;
export const CARD_NAME_MAX = 80;
export const CARD_MODEL_ID_MAX = 200;
export const CARD_TOKEN_LIMIT_MIN = 1;

export const AUTH_PASSWORD_MIN = 8;
export const AUTH_CODE_LENGTH = 6;
