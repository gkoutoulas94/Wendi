import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useStore } from './StoreContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { baseUrl } from './api';

export default function HomeScreen({ navigation }) {
  const { role, storeId, user } = useStore();
  const [stats, setStats] = useState({
    emptyTables: 0,
    openOrders: 0,
    pendingKitchen: 0,
    readyKitchen: 0,
    revenueToday: 0,
    readyOrders: [],
    paidOrdersCount: 0,
    paidOrdersTotal: 0,
  });

  const authHeader = user?.idToken
    ? { Authorization: `Bearer ${user.idToken}` }
    : {};

  useFocusEffect(
    React.useCallback(() => {
      if (!storeId) return;
      loadStats(); // πρώτη φόρτωση
      const interval = setInterval(loadStats, 10000); // auto-refresh
      return () => clearInterval(interval);
    }, [storeId, role])
  );

  const loadStats = async () => {
    try {
      // 📌 Load Tables
      const tRes = await fetch(`${baseUrl}/stores/${storeId}/tables`, {
        headers: authHeader,
      });
      const tData = await tRes.json();
      const tables = tData.documents
        ? tData.documents.map((d) => {
            const f = d.fields || {};
            return {
              id: d.name.split('/').pop(),
              status: f.status?.stringValue || 'available',
            };
          })
        : [];
      const emptyTables = tables.filter((t) => t.status === 'available').length;

      // 📌 Load Orders
      const oRes = await fetch(`${baseUrl}/stores/${storeId}/orders`, {
        headers: authHeader,
      });
      const oData = await oRes.json();
      const orders = oData.documents
        ? oData.documents.map((d) => {
            const f = d.fields || {};
            return {
              id: d.name.split('/').pop(),
              status: f.status?.stringValue,
              kitchenStatus: f.kitchenStatus?.stringValue,
              waiterId: f.waiterId?.stringValue,
              createdAt: f.createdAt?.timestampValue,
              items: f.items?.arrayValue?.values || [],
              total: (f.items?.arrayValue?.values || []).reduce((sum, v) => {
                const it = v.mapValue.fields;
                const qty = parseInt(it.qty?.integerValue || '1', 10);
                const price = Number(
                  it.price?.doubleValue ?? it.price?.integerValue ?? 0
                );
                const extras = (it.options?.arrayValue?.values || []).reduce(
                  (s, opt) => {
                    const pf = opt.mapValue.fields;
                    return (
                      s +
                      (Number(
                        pf.price?.doubleValue ?? pf.price?.integerValue ?? 0
                      ) || 0)
                    );
                  },
                  0
                );
                return sum + (price + extras) * qty;
              }, 0),
            };
          })
        : [];

      const openOrders = orders.filter((o) => o.status === 'open').length;
      const pendingKitchen = orders.filter(
        (o) => o.kitchenStatus === 'pending'
      ).length;
      const readyKitchen = orders.filter(
        (o) => o.kitchenStatus === 'ready'
      ).length;

      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

      // 📌 Kitchen ρόλος
      if (role === 'kitchen') {
        setStats({
          pendingKitchen,
          readyKitchen,
        });
        return;
      }

      if (role === 'owner') {
        // 📌 Owner βλέπει όλα τα paid orders
        const paidToday = orders.filter(
          (o) => o.status === 'paid' && o.createdAt?.startsWith(today)
        );
        const paidOrdersCount = paidToday.length;
        const paidOrdersTotal =
          Math.round(
            (paidToday.reduce((s, o) => s + o.total, 0) + Number.EPSILON) * 100
          ) / 100;

        setStats({
          emptyTables,
          openOrders,
          pendingKitchen,
          revenueToday: paidOrdersTotal,
          readyOrders: [],
          paidOrdersCount,
          paidOrdersTotal,
        });
      } else {
        // 📌 Waiter βλέπει μόνο τις δικές του παραγγελίες
        const myOrders = orders.filter((o) => o.waiterId === user.localId);

        const myPaidToday = myOrders.filter(
          (o) => o.status === 'paid' && o.createdAt?.startsWith(today)
        );
        const paidOrdersCount = myPaidToday.length;
        const paidOrdersTotal =
          Math.round(
            (myPaidToday.reduce((s, o) => s + o.total, 0) + Number.EPSILON) *
              100
          ) / 100;

        const readyOrders = myOrders.filter((o) => o.kitchenStatus === 'ready');

        setStats({
          emptyTables: 0, // δεν χρειάζεται στον waiter
          openOrders: 0,
          pendingKitchen: 0,
          revenueToday: 0,
          readyOrders,
          paidOrdersCount,
          paidOrdersTotal,
        });
      }
    } catch (e) {
      console.warn('loadStats error', e);
    }
  };

  const MetricCard = ({ icon, label, value, color, style, iconSize = 28 }) => (
    <View
      style={[
        {
          backgroundColor: '#fff',
          padding: 16,
          borderRadius: 12,
          shadowColor: '#000',
          shadowOpacity: 0.05,
          shadowRadius: 4,
          alignItems: 'center',
        },
        style, // ✅ επιτρέπει custom style από έξω (π.χ. width: '48%')
      ]}>
      <MaterialCommunityIcons name={icon} size={iconSize} color={color} />
      <Text style={{ fontSize: 18, fontWeight: 'bold', marginTop: 6 }}>
        {value}
      </Text>
      <Text style={{ color: '#555', textAlign: 'center', marginTop: 2 }}>
        {label}
      </Text>
    </View>
  );

  if (!storeId) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text>Δεν έχει επιλεγεί κατάστημα.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f9f9f9', padding: 10 }}>
      {role === 'kitchen' ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
          }}>
          <MetricCard
            icon="bell-alert"
            label="Pending Orders"
            value={stats.pendingKitchen}
            color="#FF9800"
            style={{ width: '48%', marginBottom: 12 }}
          />
          <MetricCard
            icon="check-circle"
            label="Ready Orders"
            value={stats.readyKitchen}
            color="#4CAF50"
            style={{ width: '48%', marginBottom: 12 }}
          />
        </View>
     ): role === 'owner' ? (
        <>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
            }}>
            <MetricCard
              icon="table-furniture"
              label="Τραπέζια Κενά"
              value={stats.emptyTables}
              color="#2196F3"
              style={{ width: '48%', marginBottom: 12 }}
            />
            <MetricCard
              icon="food"
              label="Ανοιχτές Παραγγελίες"
              value={stats.openOrders}
              color="#FF9800"
              style={{ width: '48%', marginBottom: 12 }}
            />
            <MetricCard
              icon="bell-alert"
              label="Pending Κουζίνας"
              value={stats.pendingKitchen}
              color="#E91E63"
              style={{ width: '48%', marginBottom: 12 }}
            />
            <MetricCard
              icon="cash-multiple"
              label="Σύνολο Σήμερα"
              value={`${stats.revenueToday}€`}
              color="#4CAF50"
              style={{ width: '48%', marginBottom: 12 }}
            />

            <TouchableOpacity
              onPress={() => navigation.navigate('Statistics')}
              style={{ width: '100%', marginBottom: 12 }}>
              <MetricCard
                icon="chart-line"
                iconSize={60}
                label="Στατιστικά Καταστήματος"
                color="#9C27B0"
                style={{ width: '100%', marginBottom: 12 }}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('WaiterStats')}
              style={{ width: '100%', marginBottom: 12 }}>
              <MetricCard
                icon="account-group"
                iconSize={60}
                label="Στατιστικά Σερβιτόρων"
                color="#3F51B5"
                style={{ width: '100%', marginBottom: 12 }}
              />
            </TouchableOpacity>
          </View>

          {/* Quick Action */}
          <TouchableOpacity
            style={{
              marginTop: 20,
              backgroundColor: '#4CAF50',
              padding: 16,
              borderRadius: 12,
              alignItems: 'center',
              marginBottom: 25,
            }}>
            <Text style={{ color: 'white', fontWeight: 'bold'}}>
              Invite Waiters
            </Text>
          </TouchableOpacity>
        </>
      ) : (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
          }}>
          <MetricCard
            icon="bell-ring"
            label="Orders Ready"
            value={stats.readyOrders.length}
            color="#E91E63"
            style={{ width: '48%', marginBottom: 12 }}
          />
          <MetricCard
            icon="check-circle"
            label="Οι δικές μου Paid Orders"
            value={stats.paidOrdersCount}
            color="#2196F3"
            style={{ width: '48%', marginBottom: 12 }}
          />
          <MetricCard
            icon="currency-eur"
            label="Δικό μου Σύνολο Σήμερα"
            value={`${stats.paidOrdersTotal}€`}
            color="#4CAF50"
            style={{ width: '48%', marginBottom: 12 }}
          />
        </View>
      )}
    </ScrollView>
  );
}
