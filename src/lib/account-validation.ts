export function passwordError(
  password: string,
  confirmation: string,
): string | null {
  if (
    password.length < 8 ||
    password.length > 128 ||
    /\s/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/\d/.test(password) ||
    !/[^a-zA-Z0-9\s]/.test(password)
  )
    return "Mật khẩu cần 8–128 ký tự, chữ hoa, chữ thường, số, ký tự đặc biệt và không có khoảng trắng.";
  if (password !== confirmation) return "Mật khẩu nhập lại không khớp.";
  return null;
}
