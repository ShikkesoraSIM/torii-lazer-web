import React, { useState } from 'react';
import AdminAnticheatAlerts from './AdminAnticheatAlerts';
import AdminAnticheatReplays from './AdminAnticheatReplays';
import {
  AdminAnticheatDossierModal,
  AdminAnticheatIntegrityTab,
  AdminAnticheatMultiAccountTab,
  AdminAnticheatOtdTab,
  AdminAnticheatTriageTab,
} from './AdminAnticheatV2';

type SubTab = 'triage' | 'integrity' | 'otd' | 'replays' | 'multi_account' | 'alerts';

const AdminAnticheat: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('triage');
  const [dossierUserId, setDossierUserId] = useState<number | null>(null);

  const tabButton = (id: SubTab, label: string) => (
    <button
      key={id}
      type="button"
      onClick={() => setSubTab(id)}
      className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
        subTab === id
          ? 'border-torii text-torii'
          : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="border-b border-card flex items-center gap-1 overflow-x-auto">
        {tabButton('triage', 'Triage & Overview')}
        {tabButton('integrity', 'Client Integrity')}
        {tabButton('otd', 'OTD & Peripherals')}
        {tabButton('replays', 'Replays (Slitwrist)')}
        {tabButton('multi_account', 'Multi-Account Graph')}
        {tabButton('alerts', 'Raw Alerts & HWID')}
      </div>
      <div>
        {subTab === 'triage' && <AdminAnticheatTriageTab onOpenDossier={setDossierUserId} />}
        {subTab === 'integrity' && <AdminAnticheatIntegrityTab onOpenDossier={setDossierUserId} />}
        {subTab === 'otd' && <AdminAnticheatOtdTab onOpenDossier={setDossierUserId} />}
        {subTab === 'replays' && <AdminAnticheatReplays />}
        {subTab === 'multi_account' && (
          <AdminAnticheatMultiAccountTab onOpenDossier={setDossierUserId} />
        )}
        {subTab === 'alerts' && <AdminAnticheatAlerts />}
      </div>
      <AdminAnticheatDossierModal
        userId={dossierUserId}
        onClose={() => setDossierUserId(null)}
      />
    </div>
  );
};

export default AdminAnticheat;
