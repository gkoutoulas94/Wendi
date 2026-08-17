// WaiterStatsScreen.js
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { useStore } from './StoreContext';
import { baseUrl } from './api';

export default function WaiterStatsScreen() {
  const { storeId, user } = useStore();
  const [waiterStats, setWaiterStats] = useState([]);

  const idToken = user?.idToken;
  const authHeader = useMemo(() => (
    idToken ? { Authorization: `Bearer ${idToken}` } : null
  ), [idToken]);

  useEffect(() => {
    if (!storeId || !authHeader) return;
    loadStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, idToken]);

  const num = (n) => {
    if (typeof n === 'number') return n;
    if (typeof n === 'string') return Number(n);
    return Number(n?.doubleValue ?? n?.integerValue ?? 0);
  };

  const loadStats = async () => {
    try {
      const res = await fetch(`${baseUrl}/stores/${storeId}/orders`, {
        headers: authHeader,
      });
      const data = await res.json();
      const docs = data?.documents || [];

      const orders = docs
        .map((d) => {
          const f = d.fields || {};
          const itemsArr = f.items?.arrayValue?.values || [];
          const total = itemsArr.reduce((sum, v) => {
            const it = v.mapValue?.fields || {};
            const qty = Number(it.qty?.integerValue ?? it.qty?.doubleValue ?? 1);
            const price = num(it.price);
            const extrasArr = it.options?.arrayValue?.values || [];
            const extras = extrasArr.reduce((s, opt) => {
              const pf = opt.mapValue?.fields || {};
              return s + num(pf.price);
            }, 0);
            return sum + (price + extras) * (isNaN(qty) ? 1 : qty);
          }, 0);
          return {
            waiterId: f.waiterId?.stringValue || 'unknown',
            status: f.status?.stringValue,
            total,
          };
        })
        .filter((o) => o.status === 'paid');

      const grouped = {};
      for (const o of orders) {
        if (!grouped[o.waiterId]) grouped[o.waiterId] = { count: 0, total: 0 };
        grouped[o.waiterId].count += 1;
        grouped[o.waiterId].total += o.total;
      }

      setWaiterStats(Object.entries(grouped)); // [ [waiterId, {count,total}], ... ]
    } catch (e) {
      console.warn('loadStats error', e);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f9f9f9', padding: 16 }}>
      <Text style={{ fontSize: 22, fontWeight: 'bold', marginBottom: 16 }}>
        👨‍🍳 Στατιστικά Σερβιτόρων
      </Text>

      {(!waiterStats || waiterStats.length === 0) ? (
        <Text style={{ color: '#666' }}>Δεν υπάρχουν πληρωμένες παραγγελίες.</Text>
      ) : (
        waiterStats.map(([waiterId, data]) => (
          <View
            key={waiterId}
            style={{
              backgroundColor: '#fff',
              borderRadius: 10,
              padding: 14,
              marginBottom: 10,
              shadowColor: '#000',
              shadowOpacity: 0.05,
              shadowRadius: 3,
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: '600' }}>
              Waiter ID: {waiterId}
            </Text>
            <Text>Πλήθος παραγγελιών: {data.count}</Text>
            <Text>Συνολικά έσοδα: {data.total.toFixed(2)}€</Text>
          </View>
        ))
      )}
      <Text style={{ marginBottom: 24 }} />
    </ScrollView>
  );
}
