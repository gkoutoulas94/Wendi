import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { NavigationContainer } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import NotificationOverlay from './NotificationOverlay';
import AsyncStorage from '@react-native-async-storage/async-storage';

import MenuScreen from './MenuScreen';
import OrdersScreen from './OrdersScreen';
import TablesScreen from './TablesScreen';
import HomeScreen from './HomeScreen';
import KitchenTabs from './KitchenTabs';
import StatisticsScreen from './StatisticsScreen';
import WaiterStatsScreen from './WaiterStatsScreen';
import { StoreProvider, useStore } from './StoreContext';
import { OnboardingFlow } from './OnboardingFlow';
import { styles } from './styles';

import { saveAuth, loadAuth, clearAuth } from './authStore';
import { refreshIdToken } from './refreshIdToken';

import OptionsStack from './OptionsStack';
import RoleLanding from './RoleLanding';

// --- Firebase REST Config ---
const projectId = 'wendi-45a8c';
const apiKey = 'AIzaSyBD2bwlkIRnHaRpNEv4O_EqHWxPW-mGL2s';

// Helper για Firestore REST
export const baseUrl =
  `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;

// --- Anonymous Sign-in helper (REUSE ή δημιουργία μία φορά) ---
async function signInAnonymouslyOrReuse() {
  const saved = await loadAuth();
  if (saved?.isAnonymous && saved.refreshToken) {
    try {
      const refreshed = await refreshIdToken(apiKey, saved.refreshToken);
      const merged = {
        ...saved,
        idToken: refreshed.idToken,
        refreshToken: refreshed.refreshToken ?? saved.refreshToken,
        localId: refreshed.localId,
      };
      await saveAuth(merged);
      return merged;
    } catch {
      // fallthrough -> create new anon
    }
  }

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ returnSecureToken: true }),
    }
  );
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);

  const authObj = {
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    localId: data.localId,
    isAnonymous: true,
  };
  await saveAuth(authObj);
  return authObj;
}

/* ===========================
   AUTH SCREENS (Owner)
=========================== */

function LoginScreen({ onLogin, onGoSignup }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const login = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, returnSecureToken: true }),
        }
      );
      const data = await res.json();
      if (data.error) {
        setError(data.error.message);
      } else {
        const authObj = {
          idToken: data.idToken,
          refreshToken: data.refreshToken,
          localId: data.localId,
          email: data.email,
          isAnonymous: false,
        };
        await saveAuth(authObj);
        onLogin(authObj);
      }
    } catch (e) {
      setError('Network error');
    }
    setLoading(false);
  };

  return (
    <View style={styles.centered}>
      <Text style={styles.title}>🔑 Login (Owner)</Text>
      <TextInput
        placeholder="Email"
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
      />
      <TextInput
        placeholder="Password"
        style={styles.input}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      {error ? <Text style={{ color: 'red' }}>{error}</Text> : null}
      <TouchableOpacity style={styles.confirmButton} onPress={login}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={{ color: 'white', fontWeight: 'bold' }}>Login</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.confirmButton, { backgroundColor: '#2196F3' }]}
        onPress={onGoSignup}
      >
        <Text style={{ color: 'white', fontWeight: 'bold' }}>
          Δημιουργία λογαριασμού
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function SignupScreen({ onSignup, onGoLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const signup = async () => {
    setLoading(true);
    setErr('');
    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, returnSecureToken: true }),
        }
      );
      const data = await res.json();
      if (data.error) {
        setErr(data.error.message);
      } else {
        const authObj = {
          idToken: data.idToken,
          refreshToken: data.refreshToken,
          localId: data.localId,
          email: data.email,
          isAnonymous: false,
        };
        await saveAuth(authObj);
        onSignup(authObj);
      }
    } catch (e) {
      setErr('Network error');
    }
    setLoading(false);
  };

  return (
    <View style={styles.centered}>
      <Text style={styles.title}>🆕 Δημιουργία λογαριασμού (Owner)</Text>
      <TextInput
        placeholder="Email"
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
      />
      <TextInput
        placeholder="Password"
        style={styles.input}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      {err ? <Text style={{ color: 'red' }}>{err}</Text> : null}
      <TouchableOpacity style={styles.confirmButton} onPress={signup}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={{ color: 'white', fontWeight: 'bold' }}>Sign up</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.confirmButton, { backgroundColor: 'gray' }]}
        onPress={onGoLogin}
      >
        <Text style={{ color: 'white', fontWeight: 'bold' }}>
          Έχω ήδη λογαριασμό
        </Text>
      </TouchableOpacity>
    </View>
  );
}


/* ===========================
   OWNER STORE HUB (μετά το owner login) — με caching
=========================== */
function OwnerStoreHub({ user, onDone }) {
  const { setStoreId, setRole, baseUrl } = useStore();
  const [mode, setMode] = useState('menu'); // 'menu' | 'list' | 'create'
  const [loading, setLoading] = useState(false);
  const [stores, setStores] = useState([]);
  const [newName, setNewName] = useState('');

  const authHeader = useMemo(
    () => ({ Authorization: `Bearer ${user.idToken}` }),
    [user?.idToken]
  );

  // cache key per-user
  const CACHE_KEY = useMemo(
    () => `owner_stores_cache:${user?.localId || 'unknown'}`,
    [user?.localId]
  );

  const genJoinCode = (len = 6) => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < len; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  };

  // --- Cache helpers ---
  const loadCache = async () => {
    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed?.stores)) return null;
      return parsed.stores;
    } catch {
      return null;
    }
  };

  const saveCache = async (list) => {
    try {
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ stores: list, ts: Date.now() }));
    } catch (e) {
      // δεν πειράζει αν αποτύχει — απλά συνεχίζουμε
    }
  };

  // --- Firestore fetch (client-filter) ---
  const fetchMyStoresFromServer = async () => {
    const res = await fetch(`${baseUrl}/stores`, { headers: authHeader });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    const docs = data?.documents || [];
    const mine = docs
      .map((d) => ({
        id: d.name.split('/').pop(),
        name: d.fields?.name?.stringValue || '—',
        ownerUid: d.fields?.ownerUid?.stringValue || '',
        createdAt: d.fields?.createdAt?.timestampValue || null,
      }))
      .filter((s) => s.ownerUid === user.localId);
    return mine;
  };

  // --- Public API: φόρτωσε λίστα (με cache) ---
  const fetchMyStores = async (opts = { force: false, showLoader: true }) => {
    const { force, showLoader } = { force: false, showLoader: true, ...opts };

    // 1) Προσπάθησε cache πρώτα (αν δεν έχει ζητηθεί force)
    if (!force) {
      const cached = await loadCache();
      if (cached && Array.isArray(cached)) {
        setStores(cached);
        setMode('list'); // δείξε άμεσα τα cached
        // 2) Κάνε σιωπηλό refresh στο background (δεν «αναβοσβήνει» το UI)
        (async () => {
          try {
            const fresh = await fetchMyStoresFromServer();
            // αν διαφέρει από το cache → ενημέρωσε οθόνη & cache
            const changed =
              JSON.stringify(fresh.map(x => ({id:x.id,name:x.name,createdAt:x.createdAt}))) !==
              JSON.stringify((cached||[]).map(x => ({id:x.id,name:x.name,createdAt:x.createdAt})));
            if (changed) {
              setStores(fresh);
              saveCache(fresh);
            }
          } catch (e) {
            // ignore background errors
          }
        })();
        return;
      }
    }

    // 3) (Force ή δεν υπάρχει cache) → κανονικό fetch
    if (showLoader) setLoading(true);
    try {
      const fresh = await fetchMyStoresFromServer();
      setStores(fresh);
      setMode('list');
      saveCache(fresh);
    } catch (e) {
      console.warn('fetchMyStores error', e);
      alert('Σφάλμα φόρτωσης καταστημάτων');
    }
    if (showLoader) setLoading(false);
  };

  // --- Bind owner στο κατάστημα που διαλέγει ---
  const bindToStore = async (storeId) => {
    setLoading(true);
    try {
      // ενημέρωσε /users και βεβαιώσου ότι υπάρχει member (owner)
      await fetch(
        `${baseUrl}/users/${user.localId}?updateMask.fieldPaths=currentStoreId&updateMask.fieldPaths=role`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          body: JSON.stringify({
            fields: { currentStoreId: { stringValue: storeId }, role: { stringValue: 'owner' } },
          }),
        }
      );
      await fetch(
        `${baseUrl}/stores/${storeId}/members?documentId=${encodeURIComponent(user.localId)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          body: JSON.stringify({
            fields: { role: { stringValue: 'owner' }, name: { stringValue: 'Owner' } },
          }),
        }
      ).catch(() => {});

      setRole('owner');
      setStoreId(storeId);
      onDone && onDone();
    } catch (e) {
      console.warn('bindToStore error', e);
      alert('Σφάλμα σύνδεσης με κατάστημα');
    }
    setLoading(false);
  };

  // --- Δημιουργία νέου καταστήματος (και update cache) ---
  const createStore = async () => {
    if (!newName.trim()) return alert('Δώσε όνομα καταστήματος');
    setLoading(true);
    try {
      const storeId = `store-${user.localId}-${Date.now()}`;
      const joinCode = genJoinCode();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const nowIso = new Date().toISOString();

      await fetch(`${baseUrl}/stores?documentId=${encodeURIComponent(storeId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({
          fields: {
            name: { stringValue: newName.trim() },
            ownerUid: { stringValue: user.localId },
            joinCode: { stringValue: joinCode },
            joinCodeExpiresAt: { timestampValue: expiresAt },
            maxWaiters: { integerValue: '0' },
            maxKitchens: { integerValue: '0' },
            createdAt: { timestampValue: nowIso },
          },
        }),
      });

      await fetch(
        `${baseUrl}/stores/${storeId}/members?documentId=${encodeURIComponent(user.localId)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          body: JSON.stringify({
            fields: { role: { stringValue: 'owner' }, name: { stringValue: 'Owner' } },
          }),
        }
      );

      await fetch(
        `${baseUrl}/users/${user.localId}?updateMask.fieldPaths=currentStoreId&updateMask.fieldPaths=role`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          body: JSON.stringify({
            fields: { currentStoreId: { stringValue: storeId }, role: { stringValue: 'owner' } },
          }),
        }
      );

      alert(`Δημιουργήθηκε!\nΚωδικός για προσωπικό: ${joinCode}`);

      // ➜ ενημέρωσε τοπικό state + cache χωρίς να περιμένεις νέο fetch
      const newEntry = {
        id: storeId,
        name: newName.trim(),
        ownerUid: user.localId,
        createdAt: nowIso,
      };
      const updated = [newEntry, ...stores];
      setStores(updated);
      saveCache(updated);

      setRole('owner');
      setStoreId(storeId);
      onDone && onDone();
    } catch (e) {
      console.warn('createStore error', e);
      alert('Σφάλμα δημιουργίας καταστήματος');
    }
    setLoading(false);
  };

  // -------- UI --------
  if (mode === 'list') {
    return (
      <View style={{ flex: 1, padding: 16 }}>
        <Text style={{ fontSize: 20, fontWeight: '700', marginBottom: 12 }}>
          Τα καταστήματά μου
        </Text>

        <TouchableOpacity
          onPress={() => fetchMyStores({ force: true, showLoader: true })}
          style={{
            alignSelf: 'flex-start',
            paddingVertical: 8,
            paddingHorizontal: 12,
            borderRadius: 8,
            backgroundColor: '#eee',
            marginBottom: 10,
          }}
        >
          <Text>Ανανέωση</Text>
        </TouchableOpacity>

        {loading ? (
          <ActivityIndicator />
        ) : stores.length === 0 ? (
          <Text>Δεν έχετε ακόμη καταστήματα.</Text>
        ) : (
          stores.map((s) => (
            <TouchableOpacity
              key={s.id}
              onPress={() => bindToStore(s.id)}
              style={{
                padding: 14,
                borderRadius: 10,
                backgroundColor: '#fff',
                marginBottom: 10,
                borderWidth: 1,
                borderColor: '#eee',
              }}
            >
              <Text style={{ fontWeight: '600' }}>{s.name}</Text>
              <Text style={{ color: '#666', marginTop: 4 }}>{s.id}</Text>
              {s.createdAt ? (
                <Text style={{ color: '#999', marginTop: 4, fontSize: 12 }}>
                  Δημιουργήθηκε: {new Date(s.createdAt).toLocaleString()}
                </Text>
              ) : null}
            </TouchableOpacity>
          ))
        )}

        <TouchableOpacity
          onPress={() => setMode('menu')}
          style={{
            marginTop: 'auto',
            padding: 14,
            borderRadius: 10,
            backgroundColor: '#9E9E9E',
          }}
        >
          <Text style={{ color: 'white', textAlign: 'center', fontWeight: '700' }}>
            Πίσω
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (mode === 'create') {
    return (
      <View style={{ flex: 1, padding: 16 }}>
        <Text style={{ fontSize: 20, fontWeight: '700', marginBottom: 12 }}>
          Δημιουργία νέου καταστήματος
        </Text>
        <TextInput
          placeholder="Όνομα καταστήματος"
          value={newName}
          onChangeText={setNewName}
          style={{
            backgroundColor: '#fff',
            padding: 12,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: '#eee',
            marginBottom: 14,
          }}
        />
        <TouchableOpacity
          onPress={createStore}
          disabled={loading}
          style={{
            padding: 14,
            borderRadius: 10,
            backgroundColor: '#4CAF50',
            marginBottom: 12,
            opacity: loading ? 0.6 : 1,
          }}
        >
          <Text style={{ color: 'white', textAlign: 'center', fontWeight: '700' }}>
            {loading ? '...' : 'Δημιουργία'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setMode('menu')}
          style={{ padding: 14, borderRadius: 10, backgroundColor: '#9E9E9E' }}
        >
          <Text style={{ color: 'white', textAlign: 'center', fontWeight: '700' }}>
            Πίσω
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // menu
  return (
    <View style={{ flex: 1, padding: 16, justifyContent: 'center' }}>
      <Text style={{ fontSize: 22, fontWeight: '700', textAlign: 'center', marginBottom: 18 }}>
        Επιλογές ιδιοκτήτη
      </Text>

      <TouchableOpacity
        onPress={() => fetchMyStores({ force: false, showLoader: true })}
        style={{ padding: 16, borderRadius: 12, backgroundColor: '#2196F3', marginBottom: 12 }}
      >
        <Text style={{ color: 'white', textAlign: 'center', fontWeight: '700' }}>
          Τα καταστήματά μου
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => setMode('create')}
        style={{ padding: 16, borderRadius: 12, backgroundColor: '#9C27B0' }}
      >
        <Text style={{ color: 'white', textAlign: 'center', fontWeight: '700' }}>
          Δημιουργία νέου καταστήματος
        </Text>
      </TouchableOpacity>
    </View>
  );
}





/* ===========================
   TABS
=========================== */
const Tab = createBottomTabNavigator();
const HomeStack = createNativeStackNavigator();

function HomeStackScreen({ user, onLogout }) {
  return (
    <HomeStack.Navigator>
      <HomeStack.Screen name="HomeMain" options={{ headerShown: false }}>
        {(props) => <HomeScreen {...props} />}
      </HomeStack.Screen>
      <HomeStack.Screen name="Statistics" options={{ title: 'Στατιστικά', headerShown: false }}>
        {(props) => <StatisticsScreen {...props} user={user} />}
      </HomeStack.Screen>
      <HomeStack.Screen name="WaiterStats" options={{ title: 'Στατιστικά Σερβιτόρων', headerShown: false }}>
        {(props) => <WaiterStatsScreen {...props} user={user} />}
      </HomeStack.Screen>
    </HomeStack.Navigator>
  );
}

function MainTabs({ user, onLogout }) {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          let iconName;
          if (route.name === 'Home') iconName = 'home';
          else if (route.name === 'Menu') iconName = 'silverware-fork-knife';
          else if (route.name === 'Orders') iconName = 'file-document-outline';
          else if (route.name === 'Tables') iconName = 'table-furniture';
          else if (route.name === 'Options') iconName = 'cog';
          return <MaterialCommunityIcons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#e91e63',
        tabBarInactiveTintColor: 'gray',
      })}
    >
      <Tab.Screen name="Home">
        {() => <HomeStackScreen user={user} onLogout={onLogout} />}
      </Tab.Screen>
      <Tab.Screen name="Menu">{() => <MenuScreen user={user} />}</Tab.Screen>
      <Tab.Screen name="Orders">{() => <OrdersScreen user={user} />}</Tab.Screen>
      <Tab.Screen name="Tables">{() => <TablesScreen user={user} />}</Tab.Screen>
      <Tab.Screen name="Options" options={{ title: 'Options', headerShown: false }}>
        {() => <OptionsStack onLogout={onLogout} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

/* ===========================
   APP
=========================== */

export default function App() {
  const [user, setUser] = useState(null);
  const [preAuthStage, setPreAuthStage] = useState('role');
  const [pendingRole, setPendingRole] = useState(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    (async () => {
      // Δεν κάνουμε restore καθόλου στην εκκίνηση,
      // ώστε να δείχνουμε ΠΑΝΤΑ RoleLanding (Ιδιοκτήτης/Σερβιτόρος/Κουζίνα)
      setBooting(false);
    })();
  }, []);


  const handlePickOwner = () => {
    setPendingRole('owner');
    setPreAuthStage('login'); // ➜ owner auth
  };
  const handlePickWaiter = async () => {
    try {
      const u = await signInAnonymouslyOrReuse();
      setPendingRole('waiter');
      setUser(u);
    } catch {
      alert('Αποτυχία anonymous login');
    }
  };
  const handlePickKitchen = async () => {
    try {
      const u = await signInAnonymouslyOrReuse();
      setPendingRole('kitchen');
      setUser(u);
    } catch {
      alert('Αποτυχία anonymous login');
    }
  };

  const renderPreAuth = () => {
    if (preAuthStage === 'role') {
      return (
        <RoleLanding
          onOwner={handlePickOwner}
          onWaiter={handlePickWaiter}
          onKitchen={handlePickKitchen}
        />
      );
    }
    if (preAuthStage === 'login') {
      return (
        <LoginScreen
          onLogin={(u) => { setUser(u); }}
          onGoSignup={() => setPreAuthStage('signup')}
        />
      );
    }
    if (preAuthStage === 'signup') {
      return (
        <SignupScreen
          onSignup={(u) => { setUser(u); }}
          onGoLogin={() => setPreAuthStage('login')}
        />
      );
    }
    return null;
  };

  if (booting) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
        <Text style={{ marginTop: 8 }}>Εκκίνηση…</Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      {user ? (
        <StoreProvider user={user} baseUrl={baseUrl}>
          <NotificationOverlay />
          <GateAfterLogin
            user={user}
            pendingRole={pendingRole}
            onLogout={async (mode = 'soft') => {
              if (mode === 'full') {
                try {
                  await clearAuth();
                } catch (e) {
                  console.warn('clearAuth failed', e);
                }
              }
              setUser(null);
              setPendingRole(null);
              setPreAuthStage('role');
            }}
          />
        </StoreProvider>
      ) : (
        renderPreAuth()
      )}
    </NavigationContainer>
  );
}

function GateAfterLogin({ user, onLogout, pendingRole }) {
  const { storeId, role, userDocLoaded } = useStore();
  const [showOwnerHub, setShowOwnerHub] = useState(() => !user?.isAnonymous);

  useEffect(() => {
    // κάθε νέο login owner → ξαναδείξε το hub
    setShowOwnerHub(!user?.isAnonymous);
  }, [user?.localId, user?.isAnonymous]);

  if (!userDocLoaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
        <Text style={{ marginTop: 8 }}>Φόρτωση…</Text>
      </View>
    );
  }

  // Waiter/Kitchen (anonymous) χωρίς store ακόμα → Join flow
  if (!storeId && user?.isAnonymous) {
    return (
      <OnboardingFlow
        key={pendingRole || 'no-role'}
        user={user}
        baseUrl={baseUrl}
        initialRole={pendingRole}
      />
    );
  }

  // Owner: ΔΕΙΞΕ ΠΑΝΤΑ το OwnerStoreHub αμέσως μετά το login (μία φορά),
  // ανεξάρτητα αν έχει ήδη currentStoreId / role.
  if (!user?.isAnonymous && showOwnerHub) {
    return <OwnerStoreHub user={user} onDone={() => setShowOwnerHub(false)} />;
  }

  if (role === 'kitchen') {
    return <KitchenTabs user={user} onLogout={onLogout} />;
  }

  return <MainTabs user={user} onLogout={onLogout} />;
}
