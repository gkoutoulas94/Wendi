// StatisticsScreen.js
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Dimensions, TouchableOpacity } from 'react-native';
import { LineChart, BarChart } from 'react-native-chart-kit';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from './StoreContext';
import { baseUrl } from './api';

export default function StatisticsScreen() {
  const { storeId, user } = useStore();
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('7d');
  const screenWidth = Dimensions.get('window').width;

  const idToken = user?.idToken;
  const authHeader = useMemo(() => (
    idToken ? { Authorization: `Bearer ${idToken}` } : null
  ), [idToken]);

  useEffect(() => {
    if (!storeId || !authHeader) return;
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, idToken]);

  const num = (n) => {
    if (typeof n === 'number') return n;
    if (typeof n === 'string') return Number(n);
    return Number(n?.doubleValue ?? n?.integerValue ?? 0);
  };

  const parseDate = (ts) => {
    if (!ts) return null;
    // Firestore REST δίνει ISO-like string
    const d = new Date(ts);
    return isNaN(d.getTime()) ? null : d;
  };

  const loadOrders = async () => {
    try {
      const res = await fetch(`${baseUrl}/stores/${storeId}/orders`, { headers: authHeader });
      const data = await res.json();
      const docs = data?.documents || [];

      const parsed = docs.map((d) => {
        const f = d.fields || {};
        const createdAt = f.createdAt?.timestampValue || '';
        const itemsArr = f.items?.arrayValue?.values || [];

        const items = itemsArr.map((v) => {
          const it = v.mapValue?.fields || {};
          const qty = Number(it.qty?.integerValue ?? it.qty?.doubleValue ?? 1);
          const price = num(it.price);
          const options = it.options?.arrayValue?.values || [];
          const extras = options.reduce((s, opt) => {
            const pf = opt.mapValue?.fields || {};
            return s + num(pf.price);
          }, 0);
          return {
            name: it.name?.stringValue || '—',
            category: it.category?.stringValue || 'Λοιπά',
            qty: isNaN(qty) ? 1 : qty,
            lineTotal: (price + extras) * (isNaN(qty) ? 1 : qty),
          };
        });

        const total = items.reduce((s, it) => s + it.lineTotal, 0);

        return {
          id: d.name.split('/').pop(),
          status: f.status?.stringValue,
          total,
          createdAt,
          items,
        };
      });

      setOrders(parsed.filter((o) => o.status === 'paid'));
    } catch (e) {
      console.warn('loadOrders error', e);
    }
  };

  // Φιλτράρισμα με βάση ημερομηνία
  const now = new Date();
  let filtered = orders;
  if (filter !== 'all') {
    const days = filter === '7d' ? 7 : 30;
    const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    filtered = orders.filter((o) => {
      const d = parseDate(o.createdAt);
      return d && d >= cutoff;
    });
  }

  // KPIs
  const totalRevenue = filtered.reduce((s, o) => s + o.total, 0);
  const totalCount = filtered.length;
  const avg = totalCount > 0 ? (totalRevenue / totalCount).toFixed(2) : '0.00';

  // Group ανά μέρα
  const daily = {};
  for (const o of filtered) {
    const day = (o.createdAt || '').split('T')[0] || '—';
    if (!daily[day]) daily[day] = 0;
    daily[day] += o.total;
  }
  const labels = Object.keys(daily).length ? Object.keys(daily) : [''];
  const values = Object.values(daily).length ? Object.values(daily) : [0];

  // Group ανά κατηγορία
  const categoryTotals = {};
  for (const o of filtered) {
    for (const it of o.items) {
      const cat = it.category || 'Λοιπά';
      categoryTotals[cat] = (categoryTotals[cat] || 0) + it.lineTotal;
    }
  }
  const categoryLabels = Object.keys(categoryTotals);
  const categoryValues = Object.values(categoryTotals);

  // Top 5 items
  const itemCount = {};
  for (const o of filtered) {
    o.items.forEach((it) => {
      itemCount[it.name] = (itemCount[it.name] || 0) + it.qty;
    });
  }
  const topItems = Object.entries(itemCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const MetricCard = ({ icon, label, value, color }) => (
    <View
      style={{
        backgroundColor: '#fff',
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 4,
        flex: 1,
        margin: 6,
      }}
    >
      <MaterialCommunityIcons name={icon} size={28} color={color} />
      <Text style={{ fontSize: 18, fontWeight: 'bold', marginTop: 6 }}>{value}</Text>
      <Text style={{ color: '#555', textAlign: 'center', marginTop: 2 }}>{label}</Text>
    </View>
  );

  const FilterButton = ({ label, value }) => (
    <TouchableOpacity
      onPress={() => setFilter(value)}
      style={{
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 8,
        backgroundColor: filter === value ? '#9C27B0' : '#eee',
        marginRight: 10,
      }}
    >
      <Text style={{ color: filter === value ? 'white' : '#333', fontWeight: '600' }}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f9f9f9', padding: 10 }}>
      <Text style={{ fontSize: 22, fontWeight: 'bold', marginBottom: 10 }}>📊 Στατιστικά</Text>

      {/* Φίλτρα */}
      <View style={{ flexDirection: 'row', marginBottom: 10 }}>
        <FilterButton label="7 ημέρες" value="7d" />
        <FilterButton label="30 ημέρες" value="30d" />
        <FilterButton label="Όλα" value="all" />
      </View>

      {/* KPI Cards */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <MetricCard icon="cash-multiple" label="Σύνολο" value={`${totalRevenue.toFixed(2)}€`} color="#4CAF50" />
        <MetricCard icon="cart-check" label="Πληρωμένες" value={totalCount} color="#2196F3" />
        <MetricCard icon="calculator" label="Μ.Ο." value={`${avg}€`} color="#FF9800" />
      </View>

      {/* Line Chart - Πωλήσεις ανά ημέρα */}
      <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 20, marginBottom: 10 }}>
        📈 Πωλήσεις ανά ημέρα
      </Text>
      <LineChart
        data={{ labels, datasets: [{ data: values }] }}
        width={screenWidth - 20}
        height={220}
        yAxisLabel="€"
        chartConfig={{
          backgroundColor: '#fff',
          backgroundGradientFrom: '#fff',
          backgroundGradientTo: '#fff',
          decimalPlaces: 2,
          color: (opacity = 1) => `rgba(156, 39, 176, ${opacity})`,
          labelColor: (opacity = 1) => `rgba(0,0,0,${opacity})`,
          propsForDots: { r: '4', strokeWidth: '2', stroke: '#9C27B0' },
        }}
        bezier
        style={{ borderRadius: 12 }}
      />

      {/* Bar Chart - Έσοδα ανά κατηγορία */}
      <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 20, marginBottom: 10 }}>
        📊 Έσοδα ανά κατηγορία
      </Text>
      <BarChart
        data={{ labels: categoryLabels, datasets: [{ data: categoryValues }] }}
        width={screenWidth - 20}
        height={220}
        yAxisLabel="€"
        chartConfig={{
          backgroundColor: '#fff',
          backgroundGradientFrom: '#fff',
          backgroundGradientTo: '#fff',
          decimalPlaces: 2,
          color: (opacity = 1) => `rgba(33, 150, 243, ${opacity})`,
          labelColor: (opacity = 1) => `rgba(0,0,0,${opacity})`,
        }}
        style={{ borderRadius: 12 }}
      />

      {/* Top Items */}
      <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 20, marginBottom: 10 }}>
        🍽️ Top 5 Προϊόντα
      </Text>
      {topItems.map(([name, count]) => (
        <View
          key={name}
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            backgroundColor: '#fff',
            padding: 12,
            borderRadius: 10,
            marginBottom: 6,
          }}
        >
          <Text>{name}</Text>
          <Text style={{ fontWeight: 'bold' }}>{count} πωλήσεις</Text>
        </View>
      ))}
      <Text style={{ marginBottom: 40 }} />
    </ScrollView>
  );
}
