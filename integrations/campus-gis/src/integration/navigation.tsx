import { useCallback, type ComponentProps } from 'react';
import {
  useNavigate as useRouterNavigate,
  Link,
  type NavigateOptions,
  type To,
} from 'react-router-dom';
const embedded = () =>
  window.parent !== window ||
  document.documentElement.dataset.embedded === 'true';
// The host owns browser history. Embedded route changes replace the iframe entry
// and room selections report back to MyUIT; standalone GIS keeps its own history.
export function useGisNavigate() {
  const navigate = useRouterNavigate();
  return useCallback(
    (to: To, options?: NavigateOptions) =>
      navigate(to, { ...options, replace: embedded() || options?.replace }),
    [navigate],
  );
}
export function GisLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} replace={embedded() || props.replace} />;
}
