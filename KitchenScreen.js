import React, { useState } from 'react';
import { View, Text, TouchableOpacity, FlatList } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useStore } from './StoreContext';

export default function KitchenScreen({ user }) {
  const { storeId, baseUrl } = useStore();
  const [orders, setOrders] = useState([]);

  const authHeader = { Authorization: `Bearer ${user.idToken}` };

  useFocusEffect(
    React.useCallback(() => {
      if (!storeId) return;
      loadOrders();
      const interval = setInterval(loadOrders, 3000);
      return () => clearInterval(interval);
    }, [storeId])
  );

  const loadOrders = async () => {
    try {
      const res = await fetch(`${baseUrl}/stores/${storeId}/orders`, {
        headers: authHeader,
      });
      const data = await res.json();
      const list = data.documents
        ? data.documents.map((d) => {
            const f = d.fields || {};
            return {
              id: d.name.split('/').pop(),
              tableName: f.tableName?.stringValue || 'Unknown',
              items: (f.items?.arrayValue?.values || []).map((v) => {
                const it = v.mapValue.fields;
                return {
                  name: it.name?.stringValue,
                  qty: parseInt(it.qty?.integerValue || '1'),
                  note: it.note?.stringValue || '',
                  options: (it.options?.arrayValue?.values || []).map((o) => {
                    const of = o.mapValue.fields;
                    return {
                      label: of.label?.stringValue,
                      price:
                        Number(
                          of.price?.doubleValue ?? of.price?.integerValue ?? 0
                        ) || 0,
                    };
                  }),
                };
              }),
              kitchenStatus: f.kitchenStatus?.stringValue || 'pending',
            };
          })
        : [];
      setOrders(list.filter((o) => o.kitchenStatus === 'pending'));
    } catch (e) {
      console.warn('loadOrders error', e);
    }
  };

  const markReady = async (orderId) => {
    try {
      await fetch(
        `${baseUrl}/stores/${storeId}/orders/${orderId}?updateMask.fieldPaths=kitchenStatus`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          body: JSON.stringify({
            fields: { kitchenStatus: { stringValue: 'ready' } },
          }),
        }
      );
      loadOrders();
    } catch (e) {
      console.warn('markReady error', e);
    }
  };

  const OrderCard = ({ order }) => (
    <View
      style={{
        backgroundColor: '#fff',
        marginVertical: 8,
        padding: 16,
        borderRadius: 10,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 3,
      }}>
      <Text style={{ fontSize: 18, fontWeight: 'bold' }}>
        Table: {order.tableName}
      </Text>

      {order.items.map((it, i) => (
        <View key={i} style={{ marginTop: 6 }}>
          <Text style={{ fontSize: 16 }}>
            • {it.qty} × {it.name}
          </Text>

          {it.options?.length > 0 && (
            <Text style={{ fontSize: 13, color: '#555', marginLeft: 14 }}>
              Επιλογές: {it.options.map((o) => o.label).join(', ')}
            </Text>
          )}

          {it.note ? (
            <Text style={{ fontSize: 13, color: '#777', marginLeft: 14 }}>
              Σημείωση: {it.note}
            </Text>
          ) : null}
        </View>
      ))}

      <TouchableOpacity
        style={{
          backgroundColor: '#4CAF50',
          marginTop: 12,
          padding: 10,
          borderRadius: 8,
          alignItems: 'center',
        }}
        onPress={() => markReady(order.id)}>
        <Text style={{ color: 'white', fontWeight: 'bold' }}>
          Mark as Ready
        </Text>
      </TouchableOpacity>
    </View>
  );

  if (!storeId) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Δεν έχει επιλεγεί κατάστημα.</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, padding: 16, backgroundColor: '#f5f5f5' }}>
      <FlatList
        data={orders}
        keyExtractor={(o) => o.id}
        renderItem={({ item }) => <OrderCard order={item} />}
        ListEmptyComponent={
          <Text style={{ textAlign: 'center', marginTop: 30, color: '#666' }}>
            Καμία παραγγελία σε αναμονή 💤
          </Text>
        }
      />
    </View>
  );
}
