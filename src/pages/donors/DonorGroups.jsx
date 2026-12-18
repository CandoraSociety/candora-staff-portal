import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CLASSIFICATION_FILTERS } from '@/lib/donorClassification';
import { buildDonorQuery } from '@/lib/donorQuery';

const CLASS_KEYS = CLASSIFICATION_FILTERS.filter((f) => f.value !== 'all');

export default function DonorGroups() {
  const { data, isLoading } = useQuery({
    queryKey: ['donor', 'groups'],
    queryFn: async () => {
      const classCounts = await Promise.all(CLASS_KEYS.map(async (c) => ({
        key: c.value,
        label: c.label,
        count: await base44.entities.Donor.count(buildDonorQuery({ classification: c.value })),
      })));
      let tags = [];
      try {
        const res = await base44.entities.Donor.list({ distinct: 'tags' });
        tags = (res?.items || res || []).flat().filter(Boolean);
      } catch (e) {
        tags = [];
      }
      const uniqueTags = Array.from(new Set(tags.map((t) => String(t).trim()).filter(Boolean))).sort();
      const tagCounts = await Promise.all(uniqueTags.map(async (tag) => ({
        tag,
        count: await base44.entities.Donor.count({ tags: tag }),
      })));
      return { classCounts, tagCounts };
    },
  });

  if (isLoading || !data) {
    return <div className="p-6"><div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" /></div></div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display">Donor Groups</h1>
        <p className="text-sm text-muted-foreground">Automatic donor classifications and manual donor tags. Advanced segmentation and stewardship rules are Stage 3.</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Automatic classifications</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.classCounts.map((row) => (
            <Link
              key={row.key}
              to={`/donors/list?classification=${encodeURIComponent(row.key)}`}
              className="flex items-center justify-between rounded-lg border px-4 py-3 hover:bg-muted/40"
            >
              <span className="text-sm font-medium">{row.label}</span>
              <span className="text-lg font-bold">{row.count}</span>
            </Link>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Manual tags</CardTitle></CardHeader>
        <CardContent>
          {data.tagCounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No manual donor tags recorded yet. Tags are edited on a donor profile.</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.tagCounts.map((row) => (
                <Link
                  key={row.tag}
                  to={`/donors/list?search=${encodeURIComponent(row.tag)}`}
                  className="flex items-center justify-between rounded-lg border px-4 py-3 hover:bg-muted/40"
                >
                  <span className="text-sm font-medium">{row.tag}</span>
                  <span className="text-lg font-bold">{row.count}</span>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}