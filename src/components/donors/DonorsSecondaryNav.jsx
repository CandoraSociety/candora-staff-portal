import React from 'react';
import { Link, useLocation } from 'react-router-dom';

const TABS = [
  { label: 'Overview', path: '/donors/overview' },
  { label: 'Action Centre', path: '/donors/actions' },
  { label: 'All Donors', path: '/donors/list' },
  { label: 'Donor Groups', path: '/donors/groups' },
  { label: 'Administration', path: '/donors/admin' },
];

export default function DonorsSecondaryNav() {
  const location = useLocation();
  return (
    <div className="border-b bg-background px-4 sm:px-6">
      <nav className="flex gap-1 overflow-x-auto">
        {TABS.map((tab) => {
          const active = location.pathname === tab.path;
          return (
            <Link
              key={tab.path}
              to={tab.path}
              className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}