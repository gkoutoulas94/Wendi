// StoreContext.js
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from 'react';

export const StoreCtx = createContext({
  storeId: null,
  setStoreId: () => {},
  role: null,
  setRole: () => {},
  storeName: '',
  ownerUid: '',
  user: null,
  userDocLoaded: false,
  refreshUserDoc: () => {}, // helper για on-demand refresh
  baseUrl: '',
});
export const useStore = () => useContext(StoreCtx);

export function StoreProvider({ children, user, baseUrl }) {
  const [storeId, setStoreId] = useState(null);
  const [role, setRole] = useState(null);
  const [storeName, setStoreName] = useState('');
  const [ownerUid, setOwnerUid] = useState('');
  const [userDocLoaded, setUserDocLoaded] = useState(false);
  const [currentUser, setCurrentUser] = useState(user);

  const authHeader =
    user?.idToken ? { Authorization: `Bearer ${user.idToken}` } : {};

  // 🔹 Διάβασε store doc για όνομα/ownerUid
  const readStoreDoc = useCallback(
    async (sId) => {
      if (!sId) {
        setStoreName('');
        setOwnerUid('');
        return;
      }
      try {
        const res = await fetch(`${baseUrl}/stores/${sId}`, {
          headers: authHeader,
        });
        const data = await res.json();
        if (data?.fields) {
          setStoreName(data.fields.name?.stringValue || '');
          setOwnerUid(data.fields.ownerUid?.stringValue || '');
        } else {
          setStoreName('');
          setOwnerUid('');
        }
      } catch (e) {
        console.warn('readStoreDoc error', e);
        setStoreName('');
        setOwnerUid('');
      }
    },
    [authHeader, baseUrl]
  );

  // 🔹 Owner flow: διάβασε /users/{uid}
  const readUserDoc = useCallback(async () => {
    try {
      const res = await fetch(`${baseUrl}/users/${user.localId}`, {
        headers: authHeader,
      });
      if (res.status === 404) return false; // δεν υπάρχει
      const data = await res.json();
      if (data && data.fields) {
        const sId = data.fields.currentStoreId?.stringValue || null;
        const roleVal = data.fields.role?.stringValue || null;
        setStoreId(sId);
        setRole(roleVal);
        if (sId) await readStoreDoc(sId);
        return true;
      }
      return false;
    } catch (e) {
      console.warn('readUserDoc error', e);
      return false;
    }
  }, [authHeader, baseUrl, user?.localId, readStoreDoc]);

  // 🔹 Waiter/Kitchen: derive από staffProfiles (assignedUid == uid)
  const deriveFromStaffProfile = useCallback(async () => {
    try {
      const url = `${baseUrl}:runQuery`; // …/documents:runQuery
      const body = {
        structuredQuery: {
          from: [{ collectionId: 'staffProfiles', allDescendants: true }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'assignedUid' },
              op: 'EQUAL',
              value: { stringValue: user.localId },
            },
          },
          limit: 1,
        },
      };
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify(body),
      });

      const rows = await res.json();
      const hit = Array.isArray(rows) ? rows.find((r) => r.document) : null;
      const doc = hit?.document;
      if (!doc) return false;

      // projects/.../documents/stores/{storeId}/staffProfiles/{profileId}
      const parts = (doc.name || '').split('/');
      const idx = parts.indexOf('stores');
      const sId = idx >= 0 ? parts[idx + 1] : null;
      const roleVal = doc.fields?.role?.stringValue || null;

      if (!sId || !roleVal) return false;

      setStoreId(sId);
      setRole(roleVal);
      await readStoreDoc(sId);
      return true;
    } catch (e) {
      console.warn('deriveFromStaffProfile error', e);
      return false;
    }
  }, [authHeader, baseUrl, user?.localId, readStoreDoc]);

  // 🔹 Αρχικό load
  useEffect(() => {
    let stop = false;
    (async () => {
      if (!user?.localId || !user?.idToken) return;

      if (user.isAnonymous) {
        // ➜ Waiter/Kitchen ροή: ΜΗΝ ακουμπάς /users
        await deriveFromStaffProfile(); // αν βρεθεί, θα γεμίσει storeId/role
        if (!stop) {
          setUserDocLoaded(true);
          setCurrentUser(user);
        }
        return;
      }

      // ➜ Owner ροή: χρησιμοποίησε /users
      const ok = await readUserDoc();
      if (!stop) {
        setUserDocLoaded(true);
        setCurrentUser(user);
      }
      if (!ok) {
        // Δεν υπάρχει users/{uid} — αφήνουμε storeId/role κενά (OnboardingFlow θα αναλάβει)
        setStoreId((prev) => prev ?? null);
        setRole((prev) => prev ?? null);
      }
    })();
    return () => {
      stop = true;
    };
  }, [user, readUserDoc, deriveFromStaffProfile]);

  // 🔹 Χειροκίνητο refresh
  const refreshUserDoc = useCallback(async () => {
    if (user?.isAnonymous) {
      const ok = await deriveFromStaffProfile();
      if (!ok && !storeId && !role) {
        setStoreId(null);
        setRole(null);
      }
      setUserDocLoaded(true);
      return;
    }
    let ok = await readUserDoc();
    if (!ok && !storeId && !role) {
      setStoreId(null);
      setRole(null);
    }
    setUserDocLoaded(true);
  }, [user?.isAnonymous, deriveFromStaffProfile, readUserDoc, storeId, role]);

  return (
    <StoreCtx.Provider
      value={{
        storeId,
        setStoreId,
        role,
        setRole,
        storeName,
        ownerUid,
        user: currentUser,
        userDocLoaded,
        refreshUserDoc,
        baseUrl,
      }}
    >
      {children}
    </StoreCtx.Provider>
  );
}

// helper: μονοπάτι συλλογής κάτω από store
export const storePath = (storeId, coll) =>
  `stores/${encodeURIComponent(storeId)}/${coll}`;
