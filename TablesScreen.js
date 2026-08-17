// TablesScreen.js
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  FlatList,
  TextInput,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from './StoreContext';
import { baseUrl } from './api';
import { styles } from './styles';

export default function TablesScreen({ user }) {
  const { storeId, role } = useStore();
  const [tables, setTables] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [tableCount, setTableCount] = useState(1);
  const [selectedTable, setSelectedTable] = useState(null);
  const [isTakeAway, setIsTakeAway] = useState(false);
  const [editNameVisible, setEditNameVisible] = useState(false);
  const [newTableName, setNewTableName] = useState('');

  // Order Builder
  const [orderBuilderVisible, setOrderBuilderVisible] = useState(false);
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [expandedCatId, setExpandedCatId] = useState(null);
  const [viewOrderVisible, setViewOrderVisible] = useState(false);

  const [selection, setSelection] = useState({});
  const [pendingItems, setPendingItems] = useState([]);
  const [optionsModal, setOptionsModal] = useState({
    visible: false,
    item: null,
  });

  const authHeader = { Authorization: `Bearer ${user.idToken}` };
  const POLL_MS = 5000;

  if (!storeId)
    return <Text style={{ padding: 20 }}>Δεν έχει επιλεγεί κατάστημα.</Text>;

  const mergeDuplicateItems = (items) => {
    const merged = [];
    for (const it of items) {
      const sig = JSON.stringify({
        name: it.name,
        note: it.note || '',
        options: (it.options || []).map((o) => `${o.label}:${o.price}`).sort(),
      });
      const found = merged.find((m) => m._sig === sig);
      if (found) found.qty += it.qty;
      else merged.push({ ...it, _sig: sig });
    }
    return merged.map(({ _sig, ...rest }) => rest);
  };

  const parseItemOptions = (fields) => {
    const raw = fields.options?.arrayValue?.values || [];
    return raw.map((v) => {
      if (v.mapValue?.fields) {
        const mf = v.mapValue.fields;
        const label = mf.label?.stringValue ?? '';
        const price = mf.price?.doubleValue ?? mf.price?.integerValue ?? 0;
        return { label, price: Number(price) || 0 };
      }
      if (v.stringValue) {
        return { label: v.stringValue, price: 0 };
      }
      return { label: '', price: 0 };
    });
  };

  const loadTables = async () => {
    const res = await fetch(`${baseUrl}/stores/${storeId}/tables`, {
      headers: authHeader,
    });
    const data = await res.json();
    if (!data.documents) {
      setTables([]);
      return;
    }
    const loaded = data.documents
      .map((doc) => {
        const f = doc.fields || {};
        const id = doc.name.split('/').pop();
        const name = f.name?.stringValue || id || 'Table';
        const status = f.status?.stringValue || 'available';
        return { id, name, status };
      })
      .filter((t) => !!t?.id);

    loaded.sort((a, b) => {
      const na = parseInt(String(a.name).replace(/^\D+/, ''), 10);
      const nb = parseInt(String(b.name).replace(/^\D+/, ''), 10);
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
      if (Number.isFinite(na)) return -1;
      if (Number.isFinite(nb)) return 1;
      return String(a.name).localeCompare(String(b.name));
    });

    setTables(loaded);
  };

  const loadMenuData = async () => {
    const [cRes, iRes] = await Promise.all([
      fetch(`${baseUrl}/stores/${storeId}/categories`, { headers: authHeader }),
      fetch(`${baseUrl}/stores/${storeId}/items`, { headers: authHeader }),
    ]);
    const cData = await cRes.json();
    const iData = await iRes.json();

    const cats = cData.documents
      ? cData.documents.map((d) => {
          const f = d.fields || {};
          return {
            id: d.name.split('/').pop(),
            name: f.name?.stringValue || '',
            order: parseInt(f.order?.integerValue || '0', 10),
          };
        })
      : [];
    cats.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
    setCategories(cats);

    setItems(
      iData.documents
        ? iData.documents.map((d) => ({
            id: d.name.split('/').pop(),
            name: d.fields.name.stringValue,
            price:
              d.fields.price?.doubleValue ?? d.fields.price?.integerValue ?? 0,
            category: d.fields.category.stringValue,
            options: parseItemOptions(d.fields),
            available: d.fields.available?.booleanValue !== false,
          }))
        : []
    );
  };

  useEffect(() => {
    loadTables();
    const t = setInterval(loadTables, POLL_MS);
    return () => clearInterval(t);
  }, []);

  const subtotal = Object.values(selection)
    .filter((s) => s.checked && s.item?.available !== false)
    .reduce((sum, s) => {
      const base = Number(s.item.price) || 0;
      const extras = Array.from(s.options.values()).reduce(
        (a, b) => a + (Number(b) || 0),
        0
      );
      return sum + (base + extras) * (s.qty || 1);
    }, 0);

  const newOrder = async () => {
    await loadMenuData();
    setSelection({});
    setExpandedCatId(null);
    setOrderBuilderVisible(true);
  };

  const toggleItem = (it) => {
    if (it.available === false) {
      alert('Το προϊόν δεν είναι διαθέσιμο.');
      return;
    }
    setSelection((prev) => {
      const next = { ...prev };
      if (!next[it.id]) {
        next[it.id] = {
          item: it,
          checked: true,
          qty: 1,
          options: new Map(),
          note: '',
        };
      } else {
        next[it.id].checked = !next[it.id].checked;
        if (next[it.id].checked && !next[it.id].qty) next[it.id].qty = 1;
      }
      return next;
    });
  };

  const changeQty = (itId, delta) => {
    setSelection((prev) => {
      const s = { ...prev };
      if (!s[itId]) return prev;
      const nextQty = Math.max(1, (s[itId].qty || 1) + delta);
      s[itId] = { ...s[itId], qty: nextQty, checked: true };
      return s;
    });
  };

  const addToOrder = () => {
    const chosen = Object.values(selection).filter(
      (s) => s.checked && s.item?.available !== false
    );
    if (chosen.length === 0) {
      alert('Διάλεξε τουλάχιστον 1 διαθέσιμο προϊόν.');
      return;
    }
    const added = chosen.map((s) => ({
      name: s.item.name,
      price: s.item.price,
      qty: s.qty || 1,
      options: Array.from(s.options.entries()).map(([label, price]) => ({
        label,
        price,
      })),
      note: s.note || '',
    }));

    // 🆕 Συγχώνευση με τα υπάρχοντα pendingItems
    setPendingItems((prev) => mergeDuplicateItems([...prev, ...added]));
    setSelection({});
    setExpandedCatId(null);
    alert('Προστέθηκαν στην παραγγελία!');
  };

  const loadOpenOrderForTable = async (tableId) => {
    const res = await fetch(`${baseUrl}/stores/${storeId}/orders`, {
      headers: authHeader,
    });
    const data = await res.json();
    if (!data.documents) return null;
    const docs = data.documents.map((d) => ({
      id: d.name.split('/').pop(),
      tableId: d.fields.tableId?.stringValue,
      status: d.fields.status?.stringValue,
      items: d.fields.items?.arrayValue?.values || [],
    }));
    return (
      docs.find((o) => o.tableId === tableId && o.status === 'open') || null
    );
  };

  const sendOrder = async () => {
    if (pendingItems.length === 0) {
      alert('Δεν υπάρχουν προϊόντα για αποστολή.');
      return;
    }

    const merged = mergeDuplicateItems(pendingItems);

    const values = merged.map((it) => ({
      mapValue: {
        fields: {
          name: { stringValue: it.name },
          price: { doubleValue: it.price },
          qty: { integerValue: String(it.qty) },
          options: {
            arrayValue: {
              values: it.options.map((o) => ({
                mapValue: {
                  fields: {
                    label: { stringValue: o.label },
                    price: { doubleValue: o.price || 0 },
                  },
                },
              })),
            },
          },
          note: it.note ? { stringValue: it.note } : undefined,
        },
      },
    }));

    const tableId = isTakeAway ? 'takeaway' : selectedTable?.id;
    const tableName = isTakeAway ? 'Take Away' : selectedTable?.name;

    if (!tableId) {
      alert('Δεν έχει επιλεγεί τραπέζι.');
      return;
    }

    if (isTakeAway) {
      // 🆕 ΠΑΝΤΑ νέα παραγγελία για Take Away
      await fetch(`${baseUrl}/stores/${storeId}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({
          fields: {
            tableId: { stringValue: `takeaway-${Date.now()}` }, // 🆕 μοναδικό id
            tableName: { stringValue: tableName },
            status: { stringValue: 'open' },
            kitchenStatus: { stringValue: 'pending' },
            createdAt: { timestampValue: new Date().toISOString() },
            waiterId: { stringValue: user.localId },
            items: { arrayValue: { values } },
          },
        }),
      });
    } else {
      // ✅ Κανονικά τραπέζια: ελέγχουμε αν υπάρχει ήδη ανοιχτή παραγγελία
      const existing = await loadOpenOrderForTable(tableId);
      if (existing) {
        const newArray = [...(existing.items || []), ...values];

        await fetch(
          `${baseUrl}/stores/${storeId}/orders/${existing.id}?updateMask.fieldPaths=items&updateMask.fieldPaths=status&updateMask.fieldPaths=kitchenStatus`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', ...authHeader },
            body: JSON.stringify({
              fields: {
                items: { arrayValue: { values: newArray } },
                status: { stringValue: 'open' },
                kitchenStatus: { stringValue: 'pending' },
              },
            }),
          }
        );
      } else {
        await fetch(`${baseUrl}/stores/${storeId}/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          body: JSON.stringify({
            fields: {
              tableId: { stringValue: tableId },
              tableName: { stringValue: tableName },
              status: { stringValue: 'open' },
              kitchenStatus: { stringValue: 'pending' },
              createdAt: { timestampValue: new Date().toISOString() },
              waiterId: { stringValue: user.localId },
              items: { arrayValue: { values } },
            },
          }),
        });

        await fetch(
          `${baseUrl}/stores/${storeId}/tables/${tableId}?updateMask.fieldPaths=status`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', ...authHeader },
            body: JSON.stringify({
              fields: { status: { stringValue: 'open' } },
            }),
          }
        );
      }
    }

    // 📌 Καθάρισμα state
    setPendingItems([]);
    setSelection({});
    setOrderBuilderVisible(false);
    setSelectedTable(null);
    setIsTakeAway(false);
    loadTables();
    alert('Η παραγγελία στάλθηκε!');
  };



  const tableBg = (status) => {
    if (status === 'open') return '#ffdddd'; // κόκκινο (occupied)
    return '#ddffdd'; // πράσινο (available)
  };

  const addTables = async () => {
    // Εύρεση μέγιστου αριθμού τραπεζιών
    let maxNum = 0;
    for (const t of tables || []) {
      const name = t?.name ?? '';
      const m = String(name).match(/Table\s+(\d+)/i);
      if (m) {
        const n = parseInt(m[1], 10);
        if (Number.isFinite(n)) maxNum = Math.max(maxNum, n);
      }
    }

    const creates = [];
      for (let i = 1; i <= tableCount; i++) {
        const num = maxNum + i;
        const newName = `Table ${num}`;
        const docId = `table-${num}`; // καθαρό id

        const url = `${baseUrl}/stores/${storeId}/tables?documentId=${encodeURIComponent(
          docId
        )}`;
        creates.push(
          fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeader },
            body: JSON.stringify({
              fields: {
                name: { stringValue: newName },
                status: { stringValue: 'available' },
              },
            }),
          }).then(async (res) => {
            if (!res.ok) {
              const txt = await res.text().catch(() => '');
              throw new Error(`Create ${newName} failed: ${res.status} ${txt}`);
            }
            return res.json();
          })
        );
      }

      try {
        await Promise.all(creates);
        setModalVisible(false);
        setTableCount(1);
        await loadTables(); // φρεσκάρισμα λίστας
      } catch (err) {
        alert(String(err?.message || err));
      }
    };

  const deleteTable = async () => {
    if (!selectedTable) return;
    try {
      const res = await fetch(
        `${baseUrl}/stores/${storeId}/tables/${selectedTable.id}`,
        {
          method: 'DELETE',
          headers: authHeader,
        }
      );
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Delete failed: ${res.status} ${txt}`);
      }
      setSelectedTable(null);
      await loadTables();
    } catch (e) {
      alert(String(e?.message || e));
    }
  };

  const updateTableName = async () => {
    if (!selectedTable || !newTableName.trim()) return;
    try {
      await fetch(
        `${baseUrl}/stores/${storeId}/tables/${selectedTable.id}?updateMask.fieldPaths=name`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          body: JSON.stringify({
            fields: { name: { stringValue: newTableName.trim() } },
          }),
        }
      );
      setEditNameVisible(false);
      setSelectedTable(null);
      setNewTableName('');
      await loadTables();
      alert('Το όνομα του τραπεζιού ενημερώθηκε!');
    } catch (e) {
      alert('Σφάλμα αλλαγής ονόματος τραπεζιού');
    }
  };

  const openOptionsForItem = (it) => {
    setOptionsModal({ visible: true, item: it, type: 'options' });
  };

  const toggleOption = (itemId, opt) => {
    setSelection((prev) => {
      const next = { ...prev };
      const entry = next[itemId] || {
        item: items.find((i) => i.id === itemId),
        checked: true,
        qty: 1,
        options: new Map(),
        note: '',
      };
      if (entry.options.has(opt.label)) entry.options.delete(opt.label);
      else entry.options.set(opt.label, opt.price);
      next[itemId] = entry;
      return next;
    });
  };

  const changePendingQty = (index, delta) => {
    setPendingItems((prev) => {
      const copy = [...prev];
      const item = { ...copy[index] };
      const newQty = Math.max(1, (item.qty || 1) + delta);
      item.qty = newQty;
      copy[index] = item;
      return copy;
    });
  };

  return (
    <View style={{ flex: 1, padding: 20 }}>
      {role === 'owner' && (
        <>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setModalVisible(true)}>
            <Text style={{ color: 'white', fontWeight: 'bold' }}>
              + Add New Table
            </Text>
          </TouchableOpacity>

          {/* 🆕 Νέο κουμπί Add Take Away Order */}
          <TouchableOpacity
            style={[
              styles.addButton,
              { backgroundColor: '#FF9800', marginTop: 10 },
            ]}
            onPress={async () => {
              await loadMenuData();
              setIsTakeAway(true);
              setSelectedTable(null);
              setSelection({});
              setExpandedCatId(null);
              setOrderBuilderVisible(true);
            }}>
            <Text style={{ color: 'white', fontWeight: 'bold' }}>
              + Add Take Away Order
            </Text>
          </TouchableOpacity>
        </>
      )}
      <FlatList
        data={tables}
        keyExtractor={(item) => item.id}
        numColumns={4}
        contentContainerStyle={{ marginTop: 20 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.tableBox, { backgroundColor: tableBg(item.status) }]}
            onPress={() => setSelectedTable(item)}>
            <Text style={styles.tableText}>{item.name}</Text>
          </TouchableOpacity>
        )}
      />

      {/* Add tables modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={{ fontSize: 18, marginBottom: 10 }}>
              Αριθμός Τραπεζιών
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity
                style={styles.counterButton}
                onPress={() => setTableCount(Math.max(1, tableCount - 1))}>
                <Text style={{ fontSize: 22 }}>-</Text>
              </TouchableOpacity>
              <Text style={{ fontSize: 20, marginHorizontal: 20 }}>
                {tableCount}
              </Text>
              <TouchableOpacity
                style={styles.counterButton}
                onPress={() => setTableCount(tableCount + 1)}>
                <Text style={{ fontSize: 22 }}>+</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.confirmButton} onPress={addTables}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>
                Προσθήκη
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: 'gray' }]}
              onPress={() => setModalVisible(false)}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>Άκυρο</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Table actions modal */}
      <Modal visible={!!selectedTable} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={{ fontSize: 18, marginBottom: 20 }}>
              {selectedTable?.name}
            </Text>
            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: '#4CAF50' }]}
              onPress={newOrder}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>
                New Order
              </Text>
            </TouchableOpacity>
            {role === 'owner' && (
              <>
                <TouchableOpacity
                  style={[styles.confirmButton, { backgroundColor: '#2196F3' }]}
                  onPress={() => {
                    setNewTableName(selectedTable?.name || '');
                    setEditNameVisible(true);
                  }}>
                  <Text style={{ color: 'white', fontWeight: 'bold' }}>
                    Edit Table Name
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.confirmButton, { backgroundColor: 'red' }]}
                  onPress={deleteTable}>
                  <Text style={{ color: 'white', fontWeight: 'bold' }}>
                    Delete Table
                  </Text>
                </TouchableOpacity>
              </>
            )}
            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: 'gray' }]}
              onPress={() => setSelectedTable(null)}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>Άκυρο</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={editNameVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={{ fontSize: 18, marginBottom: 10 }}>
              Επεξεργασία Ονόματος
            </Text>
            <TextInput
              value={newTableName}
              onChangeText={setNewTableName}
              placeholder="Νέο όνομα τραπεζιού"
              style={[styles.input, { width: '100%' }]}
            />
            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: '#4CAF50' }]}
              onPress={updateTableName}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>
                Αποθήκευση
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: 'gray' }]}
              onPress={() => setEditNameVisible(false)}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>Άκυρο</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ORDER BUILDER */}
      <Modal visible={orderBuilderVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View
            style={[styles.modalBox, { width: 360, alignItems: 'stretch' }]}>
            <Text style={{ fontSize: 18, fontWeight: '600', marginBottom: 6 }}>
              Νέα Παραγγελία - {isTakeAway ? 'Take Away' : selectedTable?.name}
            </Text>
            <Text style={{ color: '#666', marginBottom: 10 }}>
              Πατήστε κατηγορία για προϊόντα. Πατήστε προϊόν για επιλογές.
              Προσαρμόστε ποσότητα.
            </Text>

            <FlatList
              data={categories}
              keyExtractor={(c) => c.id}
              renderItem={({ item: cat }) => {
                const expanded = expandedCatId === cat.id;
                return (
                  <View style={{ marginBottom: 8 }}>
                    <TouchableOpacity
                      onPress={() => setExpandedCatId(expanded ? null : cat.id)}
                      style={{
                        paddingVertical: 8,
                        borderBottomWidth: 1,
                        borderColor: '#eee',
                      }}>
                      <Text style={{ fontSize: 16, fontWeight: '600' }}>
                        {cat.name} {expanded ? '▲' : '▼'}
                      </Text>
                    </TouchableOpacity>

                    {expanded &&
                      items
                        .filter(
                          (it) =>
                            it.category === cat.name && it.available !== false
                        )
                        .map((it) => {
                          const entry = selection[it.id];
                          const checked = !!entry?.checked;
                          const qty = entry?.qty || 1;
                          return (
                            <View
                              key={it.id}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                paddingVertical: 6,
                                marginLeft: 8,
                              }}>
                              <TouchableOpacity
                                onPress={() => openOptionsForItem(it)}
                                style={{ flex: 1, marginRight: 10 }}>
                                <Text>
                                  {it.name} ({it.price}€)
                                </Text>
                                {entry?.options?.size > 0 && (
                                  <Text style={{ color: '#777', fontSize: 12 }}>
                                    Επιλογές:{' '}
                                    {Array.from(entry.options.keys()).join(
                                      ', '
                                    )}
                                  </Text>
                                )}
                                {entry?.note ? (
                                  <Text style={{ color: '#555', fontSize: 12 }}>
                                    Σημείωση: {entry.note}
                                  </Text>
                                ) : null}
                              </TouchableOpacity>

                              <TouchableOpacity
                                onPress={() =>
                                  setOptionsModal({
                                    visible: true,
                                    item: it,
                                    type: 'note',
                                  })
                                }
                                style={{ marginRight: 10 }}>
                                <MaterialCommunityIcons
                                  name="note-edit"
                                  size={20}
                                  color="#333"
                                />
                              </TouchableOpacity>

                              <View
                                style={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  marginRight: 8,
                                }}>
                                <TouchableOpacity
                                  onPress={() => changeQty(it.id, -1)}
                                  style={styles.counterButton}>
                                  <Text>-</Text>
                                </TouchableOpacity>
                                <Text style={{ marginHorizontal: 8 }}>
                                  {qty}
                                </Text>
                                <TouchableOpacity
                                  onPress={() => changeQty(it.id, 1)}
                                  style={styles.counterButton}>
                                  <Text>+</Text>
                                </TouchableOpacity>
                              </View>

                              <TouchableOpacity onPress={() => toggleItem(it)}>
                                <MaterialCommunityIcons
                                  name={
                                    checked
                                      ? 'checkbox-marked'
                                      : 'checkbox-blank-outline'
                                  }
                                  size={24}
                                />
                              </TouchableOpacity>
                            </View>
                          );
                        })}
                  </View>
                );
              }}
              style={{ maxHeight: 320 }}
            />

            <Text
              style={{
                alignSelf: 'flex-end',
                marginVertical: 6,
                fontWeight: '600',
              }}>
              Υποσύνολο: {subtotal.toFixed(2)}€
            </Text>

            <View style={{ alignItems: 'center', marginTop: 25 }}>
              {/* 👉 ΝΕΟ κουμπί Add to Order */}
              <TouchableOpacity
                style={[
                  styles.confirmButton,
                  { backgroundColor: '#2196F3', width: '60%' },
                ]}
                onPress={addToOrder}>
                <Text
                  style={{
                    color: 'white',
                    fontWeight: 'bold',
                    textAlign: 'center',
                  }}>
                  Add to Order
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.confirmButton,
                  { backgroundColor: '#FF9800', width: '60%' },
                ]}
                onPress={() => setViewOrderVisible(true)}
                disabled={pendingItems.length === 0}>
                <Text
                  style={{
                    color: 'white',
                    fontWeight: 'bold',
                    textAlign: 'center',
                  }}>
                  View Order ({pendingItems.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.confirmButton,
                  { backgroundColor: '#4CAF50', width: '60%' },
                ]}
                onPress={sendOrder}>
                <Text
                  style={{
                    color: 'white',
                    fontWeight: 'bold',
                    textAlign: 'center',
                  }}>
                  Send Order
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.confirmButton,
                  { backgroundColor: 'gray', width: '60%' },
                ]}
                onPress={() => setOrderBuilderVisible(false)}>
                <Text
                  style={{
                    color: 'white',
                    fontWeight: 'bold',
                    textAlign: 'center',
                  }}>
                  Κλείσιμο
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* OPTIONS / NOTE MODAL */}
      <Modal visible={optionsModal.visible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View
            style={[styles.modalBox, { width: 320, alignItems: 'stretch' }]}>
            {optionsModal.type === 'note' ? (
              <>
                <Text
                  style={{ fontSize: 16, fontWeight: '600', marginBottom: 10 }}>
                  Σημείωση: {optionsModal.item?.name}
                </Text>
                <TextInput
                  placeholder="Γράψε σημείωση..."
                  value={selection[optionsModal.item?.id]?.note || ''}
                  onChangeText={(txt) =>
                    setSelection((prev) => {
                      const next = { ...prev };
                      const entry = next[optionsModal.item.id];
                      if (entry)
                        next[optionsModal.item.id] = { ...entry, note: txt };
                      return next;
                    })
                  }
                  style={[styles.input, { width: '100%' }]}
                  multiline
                />
              </>
            ) : (
              <>
                <Text
                  style={{ fontSize: 16, fontWeight: '600', marginBottom: 10 }}>
                  Επιλογές: {optionsModal.item?.name}
                </Text>
                {optionsModal.item?.options?.length ? (
                  optionsModal.item.options.map((opt) => {
                    const sel = selection[optionsModal.item.id];
                    const checked = !!sel?.options?.has(opt.label);
                    return (
                      <TouchableOpacity
                        key={opt.label}
                        onPress={() => toggleOption(optionsModal.item.id, opt)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingVertical: 8,
                        }}>
                        <Text>
                          {opt.label} {opt.price ? `( +${opt.price}€ )` : ''}
                        </Text>
                        <MaterialCommunityIcons
                          name={
                            checked
                              ? 'checkbox-marked'
                              : 'checkbox-blank-outline'
                          }
                          size={22}
                        />
                      </TouchableOpacity>
                    );
                  })
                ) : (
                  <Text style={{ color: '#777' }}>
                    (Δεν υπάρχουν διαθέσιμες επιλογές)
                  </Text>
                )}
              </>
            )}

            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: '#4CAF50' }]}
              onPress={() => setOptionsModal({ visible: false, item: null })}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>ΟΚ</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* VIEW ORDER MODAL */}
      <Modal visible={viewOrderVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View
            style={[styles.modalBox, { width: 340, alignItems: 'stretch' }]}>
            <Text style={{ fontSize: 18, fontWeight: '600', marginBottom: 10 }}>
              Είδη στην παραγγελία
            </Text>

            {pendingItems.length === 0 ? (
              <Text
                style={{
                  color: '#777',
                  textAlign: 'center',
                  marginVertical: 20,
                }}>
                Δεν υπάρχουν προϊόντα.
              </Text>
            ) : (
              <FlatList
                data={pendingItems}
                keyExtractor={(_, i) => i.toString()}
                renderItem={({ item, index }) => (
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingVertical: 6,
                      borderBottomWidth: 1,
                      borderColor: '#eee',
                    }}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={{ fontWeight: '600' }}>
                        {item.name} ({item.price}€)
                      </Text>
                      {item.options?.length > 0 && (
                        <Text style={{ color: '#777', fontSize: 12 }}>
                          Επιλογές:{' '}
                          {item.options.map((o) => o.label).join(', ')}
                        </Text>
                      )}
                      {item.note ? (
                        <Text style={{ color: '#555', fontSize: 12 }}>
                          Σημείωση: {item.note}
                        </Text>
                      ) : null}
                    </View>

                    {/* Ποσότητα */}
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        marginRight: 6,
                      }}>
                      <TouchableOpacity
                        onPress={() => changePendingQty(index, -1)}
                        style={styles.counterButton}>
                        <Text>-</Text>
                      </TouchableOpacity>
                      <Text style={{ marginHorizontal: 6 }}>{item.qty}</Text>
                      <TouchableOpacity
                        onPress={() => changePendingQty(index, 1)}
                        style={styles.counterButton}>
                        <Text>+</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Διαγραφή */}
                    <TouchableOpacity
                      onPress={() =>
                        setPendingItems((prev) =>
                          prev.filter((_, i) => i !== index)
                        )
                      }>
                      <MaterialCommunityIcons
                        name="close-circle"
                        size={22}
                        color="red"
                      />
                    </TouchableOpacity>
                  </View>
                )}
                style={{ maxHeight: 250 }}
              />
            )}

            <TouchableOpacity
              style={[
                styles.confirmButton,
                { backgroundColor: 'gray', marginTop: 14 },
              ]}
              onPress={() => setViewOrderVisible(false)}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>
                Κλείσιμο
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
