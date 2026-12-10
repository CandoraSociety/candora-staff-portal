import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { ExternalLink, ShieldOff } from 'lucide-react';
import SurveyFilters from '@/components/reporting/communitysurvey/SurveyFilters';
import CommunitySurveyDashboard from '@/components/reporting/communitysurvey/CommunitySurveyDashboard';
import CommunitySurveyQualitative from '@/components/reporting/communitysurvey/CommunitySurveyQualitative';
import CommunitySurveyResponses from '@/components/reporting/communitysurvey/CommunitySurveyResponses';
import CommunitySurveyDistribution from '@/components/reporting/communitysurvey/CommunitySurveyDistribution';
import CommunitySurveyReport from '@/components/reporting/communitysurvey/CommunitySurveyReport';
import { EMPTY_FILTERS, applyFilters, filterOptions } from '@/lib/communitySurveyStats';

const ADMIN_ROLES = ['super_admin', 'executive_director', 'admin'];

// Community Consultation reporting. The Reports portal gate already restricts
// this portal; this section additionally requires an administrator role, and
// every response record is admin-only at the database level too.
export default function ReportingCommunitySurvey() {
  const [access, setAccess] = useState('checking');
  const [userName, setUserName] = useState('');
  const [rows, setRows] = useState([]);
  const [analyses, setAnalyses] = useState({});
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
    const [responses, saved] = await Promise.all([
      base44.entities.CommunitySurveyResponse.list('-submitted_at'),
      base44.entities.CommunitySurveyAiAnalysis.list('-created_date'),
    ]);
    setRows((responses || []).filter(row => row.status !== 'deleted'));

    const latest = {};
    (saved || []).forEach(record => {
      if (!latest[record.question_key]) latest[record.question_key] = record;
    });
    setAnalyses(latest);
    setLoading(false);
  };

  useEffect(() => {
    if (access === 'allowed') load();
  }, [access]);

  const filtered = useMemo(() => applyFilters(rows, filters), [rows, filters]);
  const options = useMemo(() => filterOptions(rows), [rows]);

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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-accent sm:text-3xl">
            Community Consultation
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Public feedback informing Candora's next strategic plan · {rows.length} valid responses
          </p>
        </div>
        <Button variant="outline" size="sm" asChild className="gap-1.5">
          <a href="/community-survey" target="_blank" rel="noreferrer">
            <ExternalLink className="h-3.5 w-3.5" /> Open public survey
          </a>
        </Button>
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
          </TabsList>

          <TabsContent value="overview">
            <CommunitySurveyDashboard rows={filtered} />
          </TabsContent>

          <TabsContent value="written">
            <CommunitySurveyQualitative
              rows={filtered}
              filters={filters}
              analyses={analyses}
              onAnalysisSaved={(record) => {
                setAnalyses(current => ({ ...current, [record.question_key]: record }));
              }}
            />
          </TabsContent>

          <TabsContent value="responses">
            <CommunitySurveyResponses rows={filtered} allRows={rows} userName={userName} onChanged={load} />
          </TabsContent>

          <TabsContent value="distribution">
            <CommunitySurveyDistribution />
          </TabsContent>

          <TabsContent value="report">
            <CommunitySurveyReport rows={filtered} analyses={analyses} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}