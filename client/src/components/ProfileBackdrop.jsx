import { backdropSrcSet, backdropUrl } from '../utils/images.js';

function ProfileBackdrop({ favoriteTitle }) {
  const image = backdropUrl(favoriteTitle?.backdropPath);
  if (!image) return null;

  return (
    <div className="profile-backdrop" aria-hidden="true">
      <img src={image} srcSet={backdropSrcSet(favoriteTitle?.backdropPath)} sizes="100vw" alt="" className="profile-backdrop__image" fetchPriority="high" decoding="async"/>
      <div className="profile-backdrop__shade" />
    </div>
  );
}

export default ProfileBackdrop;