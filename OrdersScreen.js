// screens/OrdersScreen.js
import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from './StoreContext';
import { styles } from './styles';
import { baseUrl } from './api';

export default function OrdersScreen({ user }) {
  const { storeId } = useStore();
  const [orders, setOrders] = useState([]);
  const authHeader = { Authorization: `Bearer ${user.idToken}` };
  const POLL_MS = 10000;

  if (!storeId)
    return <Text style={{ padding: 20 }}>Δεν έχει επιλεγεί κατάστημα.</Text>;

  // --- helpers
  const parseOption = (ov) => {
    if (ov?.mapValue?.fields) {
      const f = ov.mapValue.fields;
      const label = f.label?.stringValue ?? '';
      const price = f.price?.doubleValue ?? f.price?.integerValue ?? 0;
      return { label, price: Number(price) || 0 };
    }
    if (ov?.stringValue) return { label: ov.stringValue, price: 0 };
    return { label: '', price: 0 };
  };

  const itemFromMap = (v) => {
    const m = v.mapValue?.fields || {};
    const basePrice = m.price?.doubleValue ?? m.price?.integerValue ?? 0;
    const qty = parseInt(m.qty?.integerValue || '1', 10);
    const optsRaw = m.options?.arrayValue?.values || [];
    const options = optsRaw.map(parseOption);
    const extras = options.reduce((sum, o) => sum + (Number(o.price) || 0), 0);
    const lineTotal = ((Number(basePrice) || 0) + extras) * (qty || 1);

    return {
      name: m.name?.stringValue,
      price: Number(basePrice) || 0,
      qty,
      options,
      lineTotal,
      note: m.note?.stringValue || '',
    };
  };

  const loadOrders = async () => {
    const res = await fetch(`${baseUrl}/stores/${storeId}/orders`, {
      headers: authHeader,
    });
    const data = await res.json();
    if (!data.documents) {
      setOrders([]);
      return;
    }

    const list = data.documents
      .map((d) => {
        const id = d.name.split('/').pop();
        const f = d.fields || {};
        const rawItems = f.items?.arrayValue?.values || [];
        const items = rawItems.map(itemFromMap);
        const total = items.reduce((sum, it) => sum + it.lineTotal, 0);
        return {
          id,
          tableId: f.tableId?.stringValue,
          tableName: f.tableName?.stringValue,
          status: f.status?.stringValue,
          kitchenStatus: f.kitchenStatus?.stringValue || 'pending',
          items,
          total,
          createdAt: f.createdAt?.timestampValue,
        };
      })
      .filter((o) => o.status === 'open');

    // 📌 Ταξινόμηση με βάση createdAt (παλαιότερες πρώτες)
    list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    setOrders(list);
  };



  useEffect(() => {
    loadOrders();
    const t = setInterval(loadOrders, POLL_MS);
    return () => clearInterval(t);
  }, []);

  const markPaid = async (order) => {
    await fetch(
      `${baseUrl}/stores/${storeId}/orders/${order.id}?updateMask.fieldPaths=status`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({ fields: { status: { stringValue: 'paid' } } }),
      }
    );
    if (order.tableId) {
      await fetch(
        `${baseUrl}/stores/${storeId}/tables/${order.tableId}?updateMask.fieldPaths=status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          body: JSON.stringify({
            fields: { status: { stringValue: 'available' } },
          }),
        }
      );
    }
    loadOrders();
    alert('Παραγγελία εξοφλήθηκε. Το τραπέζι είναι διαθέσιμο.');
  };

  const cancelOrder = (order) => {
    Alert.alert(
      'Ακύρωση Παραγγελίας',
      `Είσαι σίγουρος ότι θέλεις να ακυρώσεις την παραγγελία του τραπεζιού "${order.tableName}" ;`,
      [
        { text: 'Όχι', style: 'cancel' },
        {
          text: 'Ναι, ακύρωση',
          style: 'destructive',
          onPress: async () => {
            try {
              await fetch(
                `${baseUrl}/stores/${storeId}/orders/${order.id}`,
                {
                  method: 'DELETE',
                  headers: authHeader,
                }
              );

              if (order.tableId) {
                await fetch(
                  `${baseUrl}/stores/${storeId}/tables/${order.tableId}?updateMask.fieldPaths=status`,
                  {
                    method: 'PATCH',
                    headers: {
                      'Content-Type': 'application/json',
                      ...authHeader,
                    },
                    body: JSON.stringify({
                      fields: { status: { stringValue: 'available' } },
                    }),
                  }
                );
              }

              loadOrders();
              alert('Η παραγγελία ακυρώθηκε επιτυχώς.');
            } catch (e) {
              console.warn('cancelOrder error', e);
              alert('Αποτυχία ακύρωσης παραγγελίας');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={{ flex: 1, padding: 20 }}>
      <Text style={{ fontSize: 22, fontWeight: 'bold', marginBottom: 12 }}>
        🧾 Orders (Open)
      </Text>

      {orders.length === 0 ? (
        <Text style={{ color: '#666' }}>
          Δεν υπάρχουν ανοιχτές παραγγελίες.
        </Text>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o.id}
          renderItem={({ item: order }) => (
            <View
              style={{
                borderWidth: 1,
                borderColor: '#ddd',
                borderRadius: 10,
                padding: 12,
                marginBottom: 12,
                backgroundColor: order.tableId?.startsWith('takeaway')
                  ? '#F3E5F5' // ✨ απαλό μοβ για Take Away
                  : '#fff',   // λευκό για κανονικά τραπέζια
              }}>

              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                <MaterialCommunityIcons
                  name={order.tableId?.startsWith('takeaway') ? 'shopping' : 'table-furniture'}
                  size={20}
                  color={order.tableId?.startsWith('takeaway') ? '#7B1FA2' : '#2196F3'}
                  style={{ marginRight: 6 }}
                />
                <Text style={{ fontSize: 16, fontWeight: 'bold' }}>
                  {order.tableName}
                  {order.tableId?.startsWith('takeaway') ? ' (Take Away)' : ''}
                </Text>
              </View>


              {order.items.map((it, idx) => (
                <View key={idx} style={{ marginBottom: 4 }}>
                  <Text style={{ marginLeft: 6 }}>
                    • {it.name} × {it.qty} — {it.lineTotal.toFixed(2)}€
                    {it.options.length > 0 && (
                      <Text style={{ color: '#777' }}>
                        {' '}
                        (
                        {it.options
                          .map(
                            (o) => `${o.label}${o.price ? ` +${o.price}€` : ''}`
                          )
                          .join(', ')}
                        )
                      </Text>
                    )}
                  </Text>
                  {it.note ? (
                    <Text
                      style={{
                        marginLeft: 20,
                        color: '#555',
                        fontStyle: 'italic',
                      }}>
                      Σημείωση: {it.note}
                    </Text>
                  ) : null}
                </View>
              ))}

              <Text
                style={{
                  marginTop: 6,
                  fontWeight: '600',
                  alignSelf: 'flex-end',
                }}>
                Σύνολο: {order.total.toFixed(2)}€
              </Text>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                <TouchableOpacity
                  onPress={() => cancelOrder(order)}
                  style={[
                    styles.confirmButton,
                    { backgroundColor: '#d32f2f', flex: 1 },
                  ]}>
                  <Text
                    style={{
                      color: 'white',
                      fontWeight: 'bold',
                      textAlign: 'center',
                    }}>
                    Cancel Order
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => markPaid(order)}
                  style={[
                    styles.confirmButton,
                    { backgroundColor: '#4CAF50', flex: 1 },
                  ]}>
                  <Text
                    style={{
                      color: 'white',
                      fontWeight: 'bold',
                      textAlign: 'center',
                    }}>
                    Paid
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}
