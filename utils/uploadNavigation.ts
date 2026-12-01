export const UPLOAD_RETURN_PATH = '/library?upload=1';
export const UPLOAD_LOGIN_PATH = `/login?callbackUrl=${encodeURIComponent(
  UPLOAD_RETURN_PATH,
)}`;
