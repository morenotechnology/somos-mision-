import { Link, useLocation } from 'react-router-dom';

export default function GuideLink({ children, ...props }) {
  const location = useLocation();
  return <Link {...props} to="/guia" state={{ guideBackground: location }} aria-haspopup="dialog">{children}</Link>;
}
