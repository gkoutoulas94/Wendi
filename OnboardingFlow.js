// OnboardingFlow.js
import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput } from 'react-native';
import { useStore } from './StoreContext';
import { styles } from './styles';

// ⚙️ PROJECT ID για aggregation
const projectId = 'wendi-45a8c';

export function OnboardingFlow({ user, baseUrl, initialRole = null }) {
  // ΜΟΝΟ για waiter/kitchen (anonymous). Ο owner χειρίζεταιται στο App (OwnerStoreHub).
  const [role, setRole] = useState(initialRole ?? null); // 'waiter' | 'kitchen'
  const effectiveRole = role ?? initialRole;

  if (!effectiveRole) {
    // Δείξε 2 κουμπιά (χωρίς owner)
    return (
      <View style={styles.obCenter}>
        <Text style={styles.obH1}>Επιλέξτε ρόλο</Text>
        <TouchableOpacity style={styles.obBtn} onPress={() => setRole('waiter')}>
          <Text style={styles.obBtnTxt}>Σερβιτόρος</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.obBtn} onPress={() => setRole('kitchen')}>
          <Text style={styles.obBtnTxt}>Κουζίνα</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <JoinWithCode
      user={user}
      baseUrl={baseUrl}
      roleName={effectiveRole}
      label={effectiveRole === 'waiter' ? 'Σερβιτόρος' : 'Κουζίνα'}
    />
  );
}

function JoinWithCode({ user, baseUrl, roleName, label }) {
  const [storeName, setStoreName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const { setStoreId, setRole } = useStore();

  const authHeader = useMemo(() => ({ Authorization: `Bearer ${user.idToken}` }), [user?.idToken]);

  const num = (v, def = 0) =>
    Number(v?.integerValue ?? v?.doubleValue ?? v?.stringValue ?? def) || def;

  const projectPath = useMemo(() => {
    const m = baseUrl.match(/projects\/([^/]+)\/databases\/\(default\)\/documents$/);
    if (!m) return null;
    return `projects/${m[1]}/databases/(default)/documents`;
  }, [baseUrl]);

  const join = async () => {
    if (!storeName.trim() || !code.trim() || !displayName.trim()) {
      alert('Συμπλήρωσε όνομα καταστήματος, κωδικό και το δικό σου όνομα');
      return;
    }
    if (!projectPath) {
      alert('Παρακαλώ ελέγξτε το baseUrl configuration.');
      return;
    }

    setJoining(true);
    try {
      // 1) Βρες κατάστημα by joinCode (1 read)
      const rqRes = await fetch(`${baseUrl}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({
          structuredQuery: {
            select: {
              fields: [
                { fieldPath: 'name' },
                { fieldPath: 'joinCode' },
                { fieldPath: 'joinCodeExpiresAt' },
                { fieldPath: 'maxWaiters' },
                { fieldPath: 'maxKitchens' },
              ],
            },
            from: [{ collectionId: 'stores' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'joinCode' },
                op: 'EQUAL',
                value: { stringValue: code.trim().toUpperCase() },
              },
            },
            limit: 1,
          },
        }),
      });

      const rows = await rqRes.json();
      const hit = Array.isArray(rows) ? rows.find((r) => r.document) : null;
      if (!hit) {
        throw new Error('Λάθος κωδικός ή δεν βρέθηκε κατάστημα για αυτόν τον κωδικό.');
      }

      const doc = hit.document;
      const parts = (doc.name || '').split('/');
      const storeId = parts[parts.indexOf('stores') + 1];
      const f = doc.fields || {};

      // 2) Όνομα καταστήματος πρέπει να ταιριάζει
      const serverStoreName = f.name?.stringValue || '';
      if (serverStoreName.trim().toLowerCase() !== storeName.trim().toLowerCase()) {
        throw new Error('Το όνομα καταστήματος δεν ταιριάζει με τον κωδικό.');
      }

      // 3) Λήξη κωδικού
      const expiresAt = f.joinCodeExpiresAt?.timestampValue;
      if (expiresAt && new Date(expiresAt).getTime() < Date.now()) {
        throw new Error('Ο κωδικός έχει λήξει.');
      }

      // 4) Όρια
      const maxWaiters = num(f.maxWaiters, 0);
      const maxKitchens = num(f.maxKitchens, 0);

      // 5) Αν δεν υπάρχει profile, μέτρα slots με aggregation count (1 read)
      const rolePrefix = roleName === 'waiter' ? 'waiter' : 'kitchen';
      const profileId = `${rolePrefix}:${displayName.trim()}`;
      const profileGetUrl = `${baseUrl}/stores/${storeId}/staffProfiles/${encodeURIComponent(profileId)}`;
      const pRes = await fetch(profileGetUrl, { headers: authHeader });
      let profileDoc = null;
      if (pRes.ok) profileDoc = await pRes.json();

      if (!profileDoc) {
        const aggUrl = baseUrl.replace('/documents', '/documents:runAggregationQuery');
        const aggBody = {
          structuredAggregationQuery: {
            aggregations: [{ alias: 'tot', count: {} }],
            structuredQuery: {
              from: [{ collectionId: 'staffProfiles' }],
              where: {
                compositeFilter: {
                  op: 'AND',
                  filters: [
                    {
                      fieldFilter: {
                        field: { fieldPath: '__name__' },
                        op: 'HAS_PREFIX',
                        value: {
                          referenceValue: `projects/${projectId}/databases/(default)/documents/stores/${storeId}/staffProfiles`
                        }
                      }
                    },
                    {
                      fieldFilter: {
                        field: { fieldPath: 'role' },
                        op: 'EQUAL',
                        value: { stringValue: roleName }
                      }
                    }
                  ]
                }
              }
            }
          }
        };
        const aggRes = await fetch(aggUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          body: JSON.stringify(aggBody),
        });
        const aggRows = await aggRes.json();
        const aggHit = Array.isArray(aggRows) ? aggRows.find(r => r.result && r.result.aggregateFields && r.result.aggregateFields.tot) : null;
        const used = Number(aggHit?.result?.aggregateFields?.tot?.integerValue ?? 0);
        const limit = roleName === 'waiter' ? maxWaiters : maxKitchens;
        if (limit > 0 && used >= limit) {
          throw new Error(`Το όριο για ${label} (${limit}) έχει συμπληρωθεί.`);
        }
      }

      // 6) 1 commit για profile + member
      const nowIso = new Date().toISOString();
      const staffProfileName = `${projectPath}/stores/${storeId}/staffProfiles/${encodeURIComponent(profileId)}`;
      const memberDocName    = `${projectPath}/stores/${storeId}/members/${encodeURIComponent(user.localId)}`;

      const staffFields = {
        role:        { stringValue: roleName },
        name:        { stringValue: displayName.trim() },
        assignedUid: { stringValue: user.localId },
        updatedAt:   { timestampValue: nowIso },
        lastSeen:    { timestampValue: nowIso },
      };
      if (!profileDoc) staffFields.createdAt = { timestampValue: nowIso };

      const writes = [
        { update: { name: staffProfileName, fields: staffFields } },
        {
          update: {
            name: memberDocName,
            fields: { role: { stringValue: roleName }, name: { stringValue: displayName.trim() } },
          },
        },
      ];

      const commitRes = await fetch(`${baseUrl}:commit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({ writes }),
      });
      if (!commitRes.ok) {
        const t = await commitRes.text();
        throw new Error(`Commit failed: ${t}`);
      }

      // Τοπικά
      setStoreId(storeId);
      setRole(roleName);
      alert(`Συνδέθηκες επιτυχώς ως ${label} (${displayName.trim()})!`);
    } catch (e) {
      console.warn(e);
      alert(e?.message || 'Σφάλμα σύνδεσης');
    }
    setJoining(false);
  };

  return (
    <View style={styles.obCenter}>
      <Text style={styles.obH1}>Σύνδεση ως {label}</Text>
      <TextInput
        placeholder="Όνομα καταστήματος"
        style={styles.obInput}
        value={storeName}
        onChangeText={setStoreName}
      />
      <TextInput
        placeholder={`Το όνομά σου (${label})`}
        style={styles.obInput}
        value={displayName}
        onChangeText={setDisplayName}
        autoCapitalize="words"
      />
      <TextInput
        placeholder="Μοναδικός κωδικός"
        style={styles.obInput}
        value={code}
        onChangeText={setCode}
        autoCapitalize="characters"
      />
      <TouchableOpacity style={styles.obBtn} onPress={join} disabled={joining}>
        <Text style={styles.obBtnTxt}>{joining ? '...' : 'Σύνδεση'}</Text>
      </TouchableOpacity>
    </View>
  );
}
