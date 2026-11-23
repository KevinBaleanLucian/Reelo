import TitleCarousel from './TitleCarousel.jsx';
import { useTitleList } from '../hooks/useTitleList.js';

function TitleRow({ source, type, limit, variant = 'poster', ...rest }) {
  const loadCount = limit ?? (variant === 'wide' ? 9 : 20);
  const { items, status, retry } = useTitleList(source, type, loadCount);

  return (
    <TitleCarousel
      {...rest}
      variant={variant}
      items={items}
      status={status}
      onRetry={retry}
      resetKey={type}
    />
  );
}

export default TitleRow;