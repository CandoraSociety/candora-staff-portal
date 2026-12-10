import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight, Loader2, Lock } from 'lucide-react';
import SurveyProgress from '@/components/communitysurvey/SurveyProgress';
import SurveyQuestionField from '@/components/communitysurvey/SurveyQuestionField';
import SurveyContactStep from '@/components/communitysurvey/SurveyContactStep';
import SurveyThankYou from '@/components/communitysurvey/SurveyThankYou';
import { CANDORA_BRAND } from '@/lib/candoraBrand';
import {
  CONTACT_STEP_INDEX,
  SURVEY_CONFIDENTIALITY,
  SURVEY_EYEBROW,
  SURVEY_INTRO,
  SURVEY_SECTIONS,
  SURVEY_TITLE,
  SURVEY_VERSION,
  emptyAnswers,
  surveySourceFromUrl,
  validateSection,
} from '@/lib/communitySurvey';

const TOKEN_PREFIX = 'candora-community-survey-token';

// A stable token for this browser: submitting the same completed survey twice
// returns the first response instead of storing a duplicate.
function surveyToken(slug) {
  const key = `${TOKEN_PREFIX}:${slug || 'default'}`;
  try {
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    const created = crypto.randomUUID();
    window.localStorage.setItem(key, created);
    return created;
  } catch {
    return crypto.randomUUID();
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function CommunitySurvey() {
  const { slug } = useParams();
  const [survey, setSurvey] = useState(null);
  const [loadState, setLoadState] = useState('loading');
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState(emptyAnswers);
  const [contact, setContact] = useState({ email: '', phone: '', consent: false });
  const [errors, setErrors] = useState({});
  const [contactError, setContactError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [responseCode, setResponseCode] = useState('');

  const source = useMemo(() => surveySourceFromUrl(window.location.search), []);
  const token = useMemo(() => surveyToken(survey?.slug), [survey?.slug]);
  const totalSteps = SURVEY_SECTIONS.length + 1;

  // Each survey has its own page. The plain /community-survey link opens the
  // current open survey, so every link and QR code already in circulation works.
  useEffect(() => {
    let active = true;
    setLoadState('loading');
    base44.functions.invoke('getPublicSurvey', { slug: slug || '' })
      .then(response => {
        if (!active) return;
        if (response.data?.survey) {
          setSurvey(response.data.survey);
          setLoadState('ready');
        } else {
          setLoadState('missing');
        }
      })
      .catch(() => {
        if (active) setLoadState('missing');
      });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    const previous = document.title;
    document.title = `${survey?.name || 'Community Consultation Survey'} | Candora Society`;
    return () => { document.title = previous; };
  }, [survey?.name]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step, responseCode]);

  const setAnswer = (key, value) => {
    setAnswers(current => ({ ...current, [key]: value }));
    setErrors(current => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const section = SURVEY_SECTIONS[step];
  const onContactStep = step === CONTACT_STEP_INDEX;
  const labels = [...SURVEY_SECTIONS.map(item => item.title), 'Contact details'];

  const goNext = () => {
    if (!section) return;
    const found = validateSection(section, answers);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      document.getElementById(Object.keys(found)[0])?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setStep(current => current + 1);
  };

  const submit = async () => {
    const email = contact.email.trim();
    const phone = contact.phone.trim();
    const digits = phone.replace(/\D/g, '');

    if (email && !EMAIL_PATTERN.test(email)) {
      setContactError('That email address does not look right. You can correct it, or leave it blank.');
      return;
    }
    if (phone && (digits.length < 7 || digits.length > 15)) {
      setContactError('That phone number does not look right. You can correct it, or leave it blank.');
      return;
    }

    setContactError('');
    setSubmitError('');
    setSubmitting(true);

    try {
      const response = await base44.functions.invoke('communitySurveySubmit', {
        answers,
        contact: { email, phone, consent: contact.consent === true },
        source,
        referrer: document.referrer || '',
        submission_token: token,
        survey_slug: survey?.slug || '',
      });

      if (response.data?.ok) {
        setResponseCode(response.data.response_code || '');
        return;
      }
      setSubmitError(response.data?.error || 'Your response could not be sent. Please try again.');
    } catch (error) {
      setSubmitError(
        error?.response?.data?.error
        || 'Your response could not be sent. Please check your connection and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadState !== 'ready') {
    return (
      <div className="flex min-h-screen flex-col bg-muted/30">
        <BrandBand />
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          {loadState === 'loading' ? (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-7 w-7 animate-spin text-accent" />
              <p className="text-sm text-muted-foreground">Loading the survey…</p>
            </div>
          ) : (
            <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
              <h1 className="font-display text-lg font-bold text-accent">This survey is not available</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                The link may be out of date, or the survey may have been taken down. Please check the link you were
                given, or contact Candora Society for the current survey.
              </p>
            </div>
          )}
        </main>
        <PageFooter />
      </div>
    );
  }

  if (survey.status !== 'open') {
    return (
      <div className="flex min-h-screen flex-col bg-muted/30">
        <BrandBand />
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
            <h1 className="font-display text-lg font-bold text-accent">{survey.name}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {survey.status === 'draft'
                ? 'This survey is not open yet. Please check back soon.'
                : 'This survey is closed and is no longer accepting responses. Thank you to everyone who took part.'}
            </p>
          </div>
        </main>
        <PageFooter />
      </div>
    );
  }

  if (responseCode) {
    return (
      <div className="flex min-h-screen flex-col bg-muted/30">
        <BrandBand />
        <main className="flex flex-1 items-center">
          <SurveyThankYou responseCode={responseCode} />
        </main>
        <PageFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      <BrandBand />

      {step === 0 ? (
        <section className="bg-accent text-accent-foreground">
          <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              {SURVEY_EYEBROW}
            </p>
            <h1 className="mt-2 font-display text-2xl font-extrabold leading-tight sm:text-4xl">
              {SURVEY_TITLE}
            </h1>
            <p className="mt-2 text-sm font-semibold text-accent-foreground/90">{survey.name}</p>
            <div className="mt-4 h-1 w-16 rounded bg-primary" />
            {SURVEY_INTRO.map(paragraph => (
              <p key={paragraph} className="mt-3 max-w-2xl text-sm leading-relaxed text-accent-foreground/80 sm:text-base">
                {paragraph}
              </p>
            ))}
            <p className="mt-4 text-xs text-accent-foreground/60">Version {SURVEY_VERSION} · About 5 minutes</p>
          </div>
        </section>
      ) : (
        <div className="bg-accent px-4 py-3 text-accent-foreground sm:px-6">
          <p className="mx-auto max-w-3xl font-display text-sm font-bold">{SURVEY_TITLE}</p>
        </div>
      )}

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-10 pt-6 sm:px-6">
        <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
          <SurveyProgress step={step} total={totalSteps} labels={labels} />

          <div className="mt-7">
            {onContactStep ? (
              <SurveyContactStep contact={contact} onChange={setContact} error={contactError} />
            ) : (
              <div className="space-y-8">
                <div>
                  <h2 className="font-display text-xl font-bold text-accent">{section.title}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{section.description}</p>
                </div>

                {section.questions.map(question => (
                  <SurveyQuestionField
                    key={question.key}
                    question={question}
                    answers={answers}
                    onChange={setAnswer}
                    error={errors[question.key]}
                  />
                ))}
              </div>
            )}
          </div>

          {submitError && (
            <p className="mt-6 rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" role="alert">
              {submitError}
            </p>
          )}

          <div className="mt-8 flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep(current => Math.max(0, current - 1))}
              disabled={step === 0 || submitting}
              className="h-12 gap-2 text-base"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>

            {onContactStep ? (
              <Button
                type="button"
                onClick={submit}
                disabled={submitting}
                className="h-12 gap-2 px-6 text-base font-semibold"
              >
                {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</> : 'Submit my response'}
              </Button>
            ) : (
              <Button type="button" onClick={goNext} className="h-12 gap-2 px-6 text-base font-semibold">
                Continue <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {step === 0 && (
          <div className="mt-5 rounded-2xl border bg-card/70 p-5">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-accent" />
              <p className="text-sm font-semibold text-accent">Your privacy</p>
            </div>
            <ul className="mt-2 space-y-1.5">
              {SURVEY_CONFIDENTIALITY.map(line => (
                <li key={line} className="text-xs leading-relaxed text-muted-foreground">• {line}</li>
              ))}
            </ul>
          </div>
        )}
      </main>

      <PageFooter />
    </div>
  );
}

function BrandBand() {
  return (
    <header className="bg-primary">
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3 sm:px-6">
        <img
          src={CANDORA_BRAND.logoUrl}
          alt="Candora Society"
          className="h-10 w-10 rounded-lg bg-white/80 object-contain p-1"
        />
        <div>
          <p className="font-display text-sm font-bold leading-tight text-primary-foreground">Candora Society</p>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-primary-foreground/70">
            {SURVEY_EYEBROW}
          </p>
        </div>
      </div>
    </header>
  );
}

function PageFooter() {
  return (
    <footer className="border-t bg-card py-5">
      <p className="mx-auto max-w-3xl px-4 text-center text-xs leading-relaxed text-muted-foreground sm:px-6">
        {CANDORA_BRAND.legalName} · {CANDORA_BRAND.address}, {CANDORA_BRAND.city}, {CANDORA_BRAND.province} ·{' '}
        {CANDORA_BRAND.phone} · {CANDORA_BRAND.email}
      </p>
    </footer>
  );
}