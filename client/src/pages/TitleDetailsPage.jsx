import { useLocation,useNavigate,useParams } from 'react-router';
import { useEffect,useRef,useState } from 'react';
import Button from '../components/Button.jsx';
import TitleHero from '../components/TitleHero.jsx';
import TitleHeroSkeleton from '../components/TitleHeroSkeleton.jsx';
import { useTitleDetails } from '../hooks/useTitleDetails.js';
import { useTitleExtras } from '../hooks/useTitleExtras.js';
import TitleInfo from '../components/TitleInfo.jsx';
import Trailer from '../components/Trailer.jsx';
import SimilarTitles from '../components/SimilarTitles.jsx';
import {useGenreMap} from '../hooks/useGenreMap.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatYear } from '../utils/format.js';
import { useAuth } from '../hooks/useAuth.js';
import ReviewDrawer from '../components/ReviewDrawer.jsx';
import { useToast } from '../hooks/useToast.js';
import { readPendingAction,titleKeyOf } from '../utils/pendingActions.js';
import { useAuthLinkState } from '../hooks/useAuthLinkState.js';
import ReviewsSection from '../components/ReviewSection.jsx';

import { useTitleReviews } from '../hooks/useTitleReviews.js';
import './TitleDetailsPage.css';

function PageMessage({ heading, text, children }) {
  return (
    <section className="container title-page__message">
      <h1>{heading}</h1>
      <p>{text}</p>
      <div className="title-page__actions">{children}</div>
    </section>
  );
}

function scrollToTrailer() {
  const section = document.getElementById('trailer');
  if (!section) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });

  const target = section.querySelector('button, iframe') ?? section;
  target.focus({ preventScroll: true });
}

function TitleDetailsPage() {
  const { type, id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const authState = useAuthLinkState();
  const { show } = useToast();
  const { status: authStatus, user } = useAuth();

  const details = useTitleDetails(type, id);
  const country = /^[A-Z]{2}$/.test(user?.country ?? '') ? user.country : undefined;
  const extras = useTitleExtras(type, id, country, authStatus !== 'loading');
  const genreMap = useGenreMap();

  const [reviewSort, setReviewSort] = useState('recent');
  const reviews = useTitleReviews(type, id, reviewSort);

  const titleKey = titleKeyOf(type, id);
  const [reviewFor, setReviewFor] = useState(null);
  const handledActionRef = useRef(null);

  const pendingAction = readPendingAction(location.state?.pendingAction);

  const pendingRate =
    pendingAction?.kind === 'rate' &&
    pendingAction.titleKey === titleKey &&
    authStatus === 'authenticated' &&
    reviews.mineStatus !== 'loading';

  const reviewOpen = reviewFor === titleKey || pendingRate;

  function openReview(){
    if(authStatus==='authenticated'){
      setReviewFor(titleKey);
    } else {
      navigate('/login', {
        state: {...authState,pendingAction: {kind: 'rate',titleKey}},
      });
    }
  }

  function closeReview() {
    setReviewFor(null);
    if(pendingAction) {
      navigate(`${location.pathname}${location.search}`, {replace: true, state: null});
    }
  }

  function requireLoginForHelpful(review){
    navigate('/login', {
      state: {
        ...authState,
        pendingAction: {
          kind: 'helpful',
          titleKey,
          reviewId:review.id,
          authorUsername: review.author.username,
        },
      },
    });
  }


  useEffect(() => {
    if (!pendingAction || authStatus !== 'authenticated') return;
    if (pendingAction.kind ==='rate' && pendingAction.titleKey === titleKey) return;
    if (handledActionRef.current === location.key) return;

    if (pendingAction.titleKey !== titleKey) {
      handledActionRef.current = location.key;
      navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
      return;
    }

    

    if (pendingAction.kind === 'helpful') {
      if (reviews.status === 'loading') return;

      if (pendingAction.authorUsername === user?.username) {
        show('That review is yours, so it can’t be marked as helpful.');
      } else {
        const target = reviews.reviews.find((review) => review.id === pendingAction.reviewId);

        if (target && !target.votedHelpful) {
          reviews
            .vote(target.id, true)
            .then(() => show('Marked as helpful.'))
            .catch(() => show('We couldn’t save your vote. Please try again.', { tone: 'error' }));
        }
      }
    }

    handledActionRef.current = location.key;
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [pendingAction, authStatus, location, titleKey, reviews, user, navigate, show]);
  let pageTitle = 'Loading…';
  if (details.status === 'ready') {
    const year = formatYear(details.title.releaseDate);
    pageTitle = year ? `${details.title.title} (${year})` : details.title.title;
  } else if (details.status === 'not-found') {
    pageTitle = 'Title not found';
  } else if (details.status === 'error') {
    pageTitle = 'Something went wrong';
  }

  useDocumentTitle(pageTitle);

  if (details.status === 'loading') {
    return <TitleHeroSkeleton />;
  }

  if (details.status === 'not-found') {
    return (
      <PageMessage
        heading="We couldn’t find this title"
        text="It may have been removed, or the link may be wrong."
      >
        <Button to="/">Back to discover</Button>
      </PageMessage>
    );
  }

  if (details.status === 'error') {
    return (
      <PageMessage heading="Something went wrong" text="We couldn’t load this title right now.">
        <Button onClick={details.retry}>Try again</Button>
        <Button to="/" variant="secondary">
          Back to discover
        </Button>
      </PageMessage>
    );
  }

  return (
    <>
      <TitleHero
        title={details.title}
        tagline={extras.data?.tagline}
        certification={extras.data?.certification}
        onWatchTrailer={extras.data?.trailer ? scrollToTrailer : undefined}
        reeloStats={reviews.status === 'ready' ? reviews.stats : reviews.status === 'error' ? null : undefined}
        myRating={reviews.mineStatus ==='loading' ? undefined : (reviews.myReview?.rating ?? null)}
        onRate={openReview}
      />

      <div key={`${type}-${id}`} className="container title-page__sections">
        <TitleInfo extras={extras} />

        {extras.data?.trailer && (
          <Trailer trailer={extras.data.trailer} title={details.title.title} backdropPath={details.title.backdropPath} />
        )}
        
        <ReviewsSection 
          title={details.title}
          reviews={reviews}
          sort={reviewSort}
          onSortChange={setReviewSort}
          onWrite={openReview}
          onNeedLogin={requireLoginForHelpful}
          authStatus={authStatus}
        />

        <SimilarTitles title={details.title} status={extras.status} items={extras.data?.similar} genreMap={genreMap} />
      </div>

      {reviewOpen && (
        <ReviewDrawer title={details.title} review={reviews.myReview} onSave={reviews.save} onDelete={reviews.remove} onClose={closeReview} />
      )}
    </>
  );
}

export default TitleDetailsPage;