import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ExternalLink, Eye, ShieldOff } from 'lucide-react';
import SurveyFilters from '@/components/reporting/communitysurvey/SurveyFilters';
import CommunitySurveyDashboard from '@/components/reporting/communitysurvey/CommunitySurveyDashboard';
import CommunitySurveyQualitative from '@/components/reporting/communitysurvey/CommunitySurveyQualitative';
import CommunitySurveyResponses from '@/components/reporting/communitysurvey/CommunitySurveyResponses';
import CommunitySurveyDistribution from '@/components/reporting/communitysurvey/CommunitySurveyDistribution';
import CommunitySurveyReport from '@/components/reporting/communitysurvey/CommunitySurveyReport';
import CommunitySurveysTab from '@/components/reporting/communitysurvey/CommunitySurveysTab';
import SurveyPreviewDialog from '@/components/reporting/communitysurvey/SurveyPreviewDialog';
import { EMPTY_FILTERS, applyFilters, filterOptions } from '@/lib/communitySurveyStats';

const ADMIN_ROLES = ['super_admin', 'executive_director', 'admin'];

// Community Consultation reporting. The Reports portal gate already restricts
// this portal; this section additionally requires an administrator role, and
// every response record is admin-only at the database level too.
export default function ReportingCommunitySurvey() {
  const [access, setAccess] = useState('checking');
  const [userName, setUserName] = useState('');
  const [rows, setRows] = useState([]);
  const [savedAnalyses, setSavedAnalyses] = useState([]);
  const [surveys, setSurveys] = useState([]);
  const [counts, setCounts] = useState({});
  const [surveyId, setSurveyId] = useState('');
  const [previewSurvey, setPreviewSurvey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS });

  useEffect(() => {
    base44.auth.me()
      .then(user => {
        const allowed = ADMIN_ROLES.includes(user?.role);
        setUserName(user?.full_name || user?.email || '');
        setAccess(allowed ? 'allowed' : 'denied');
      })
      .catch(() => setAccess('denied'));
  }, []);

  const load = async () => {
    const [responses, saved, surveyRecords] = await Promise.all([
      base44.entities.CommunitySurveyResponse.list('-submitted_at'),
      base44.entities.CommunitySurveyAiAnalysis.list('-created_date'),
      base44.entities.CommunitySurvey.list('-created_date'),
    ]);

    setRows((responses || []).filter(row => row.status !== 'deleted'));
    setSavedAnalyses(saved || []);
    setSurveys(surveyRecords || []);

    const pairs = await Promise.all((surveyRecords || []).map(async survey => {
      const total = await base44.entities.CommunitySurveyResponse.count({ survey_id: survey.id, status: 'new' });
      return [survey.id, total];
    }));
    setCounts(Object.fromEntries(pairs));
    setLoading(false);
  };

  useEffect(() => {
    if (access === 'allowed') load();
  }, [access]);

  // The first open survey is the one the plain /community-survey link opens.
  const defaultSurvey = useMemo(() => {
    const ordered = [...surveys].sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
    return ordered.find(survey => survey.status === 'open') || ordered[0] || null;
  }, [surveys]);

  const selected = useMemo(
    () => surveys.find(survey => survey.id === surveyId) || defaultSurvey,
    [surveys, surveyId, defaultSurvey],
  );

  const surveyRows = useMemo(
    () => rows.filter(row => row.survey_id === selected?.id || (!row.survey_id && selected?.id === defaultSurvey?.id)),
    [rows, selected?.id, defaultSurvey?.id],
  );

  const analyses = useMemo(() => {
    const latest = {};
    savedAnalyses.forEach(record => {
      const belongs = record.survey_id === selected?.id || (!record.survey_id && selected?.id === defaultSurvey?.id);
      if (!belongs) return;
      if (!latest[record.question_key]) latest[record.question_key] = record;
    });
    return latest;
  }, [savedAnalyses, selected?.id, defaultSurvey?.id]);

  const filtered = useMemo(() => applyFilters(surveyRows, filters), [surveyRows, filters]);
  const options = useMemo(() => filterOptions(surveyRows), [surveyRows]);

  if (access === 'checking') {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="h-8 w-8 animate-spin rounded-full border-4 candora-spin" />
      </div>
    );
  }

  if (access === 'denied') {
    return (
      <div className="mx-auto max-w-lg rounded-xl border bg-card p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-muted">
          <ShieldOff className="h-7 w-7 text-muted-foreground" />
        </div>
        <h1 className="mt-4 font-display text-lg font-bold text-accent">Community Consultation is restricted</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Survey responses and reports contain personal information and are available to Candora administrators only.
          Ask an administrator if you need access.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-accent sm:text-3xl">
            Community Consultation
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {selected ? selected.name : 'No survey yet'} · {surveyRows.length} valid{' '}
            {surveyRows.length === 1 ? 'response' : 'responses'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {surveys.length > 1 && (
            <Select value={selected?.id || ''} onValueChange={setSurveyId}>
              <SelectTrigger className="h-8 w-[260px] text-xs" aria-label="Survey">
                <SelectValue placeholder="Choose a survey" />
              </SelectTrigger>
              <SelectContent>
                {surveys.map(survey => (
                  <SelectItem key={survey.id} value={survey.id}>{survey.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {selected && (
            <>
              <Button variant="outline" size="sm" onClick={() => setPreviewSurvey(selected)} className="gap-1.5">
                <Eye className="h-3.5 w-3.5" /> Preview survey
              </Button>
              <Button variant="outline" size="sm" asChild className="gap-1.5">
                <a href={`/community-survey/${selected.slug}`} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" /> Open public survey
                </a>
              </Button>
            </>
          )}
        </div>
      </div>

      {!loading && <SurveyFilters filters={filters} onChange={setFilters} options={options} />}

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <div className="h-8 w-8 animate-spin rounded-full border-4 candora-spin" />
        </div>
      ) : (
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList className="h-auto w-full justify-start overflow-x-auto p-1">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="written">Written responses</TabsTrigger>
            <TabsTrigger value="responses">Individual responses</TabsTrigger>
            <TabsTrigger value="distribution">Distribution</TabsTrigger>
            <TabsTrigger value="report">Board report</TabsTrigger>
            <TabsTrigger value="surveys">Surveys</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <CommunitySurveyDashboard rows={filtered} />
          </TabsContent>

          <TabsContent value="written">
            <CommunitySurveyQualitative
              rows={filtered}
              filters={filters}
              analyses={analyses}
              survey={selected}
              onAnalysisSaved={record => {
                setSavedAnalyses(current => [record, ...current]);
              }}
            />
          </TabsContent>

          <TabsContent value="responses">
            <CommunitySurveyResponses rows={filtered} allRows={surveyRows} userName={userName} onChanged={load} />
          </TabsContent>

          <TabsContent value="distribution">
            <CommunitySurveyDistribution publicPath={selected ? `/community-survey/${selected.slug}` : '/community-survey'} />
          </TabsContent>

          <TabsContent value="report">
            <CommunitySurveyReport rows={filtered} analyses={analyses} />
          </TabsContent>

          <TabsContent value="surveys">
            <CommunitySurveysTab
              surveys={surveys}
              counts={counts}
              onChanged={load}
              onPreview={setPreviewSurvey}
            />
          </TabsContent>
        </Tabs>
      )}

      <SurveyPreviewDialog
        survey={previewSurvey}
        open={Boolean(previewSurvey)}
        onOpenChange={next => { if (!next) setPreviewSurvey(null); }}
      />
    </div>
  );
}