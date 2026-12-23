import { useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router";
import { applyAuthTokenFromQuery } from "../api/client";

export default function TokenPage() {
  const location = useLocation();
  const navigate = useNavigate();

  // Обрабатываем query-параметры сразу при рендере (до редиректа),
  // чтобы при пустых параметрах токены гарантированно очистились.
  useMemo(() => applyAuthTokenFromQuery(location.search), [location.search]);

  useEffect(() => {
    navigate("/", { replace: true });
  }, [navigate]);

  return null;
}
