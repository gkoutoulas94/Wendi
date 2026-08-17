// MenuScreen.js
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  FlatList,
  Modal,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from './StoreContext';
import { useFocusEffect } from '@react-navigation/native';
import { styles } from './styles';

export default function MenuScreen({ user }) {
  const { storeId, role, baseUrl } = useStore();
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);

  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [itemModalVisible, setItemModalVisible] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [newCategoryOrder, setNewCategoryOrder] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [newOptLabel, setNewOptLabel] = useState('');
  const [newOptPrice, setNewOptPrice] = useState('');
  const [newItemOptionsList, setNewItemOptionsList] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [editVisible, setEditVisible] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [draftName, setDraftName] = useState('');
  const [draftPrice, setDraftPrice] = useState('');
  const [draftOptions, setDraftOptions] = useState([]);
  const [draftNewOptLabel, setDraftNewOptLabel] = useState('');
  const [draftNewOptPrice, setDraftNewOptPrice] = useState('');
  const [draftAvailable, setDraftAvailable] = useState(true);

  const [editCatVisible, setEditCatVisible] = useState(false);
  const [editCategory, setEditCategory] = useState(null);
  const [draftCategoryName, setDraftCategoryName] = useState('');
  const [draftCategoryOrder, setDraftCategoryOrder] = useState('');

  const authHeader = { Authorization: `Bearer ${user.idToken}` };

  if (!storeId)
    return <Text style={{ padding: 20 }}>Δεν έχει επιλεγεί κατάστημα.</Text>;
  // --- αρχικό φόρτωμα και auto-refresh ---
  useFocusEffect(
    React.useCallback(() => {
      if (!storeId) return;
      // πρώτη φόρτωση
      loadCategories();
      loadItems();
      // refresh κάθε 3s
      const interval = setInterval(() => {
        loadCategories();
        loadItems();
      }, 5000);
      return () => clearInterval(interval);
    }, [storeId])
  );
  // ---- LOADERS ----
  const parseOptionsField = (fields) => {
    const raw = fields.options?.arrayValue?.values || [];
    return raw.map((v) => {
      if (v.mapValue?.fields) {
        const mf = v.mapValue.fields;
        return {
          label: mf.label?.stringValue ?? '',
          price: Number(mf.price?.doubleValue ?? mf.price?.integerValue ?? 0),
        };
      }
      if (v.stringValue) return { label: v.stringValue, price: 0 };
      return { label: '', price: 0 };
    });
  };

  const loadCategories = async () => {
    const res = await fetch(`${baseUrl}/stores/${storeId}/categories`, {
      headers: authHeader,
    });
    const data = await res.json();
    if (data.documents) {
      const list = data.documents.map((doc) => {
        const f = doc.fields || {};
        return {
          id: doc.name.split('/').pop(),
          name: f.name.stringValue,
          order: parseInt(f.order?.integerValue || '0', 10),
        };
      });
      list.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
      setCategories(list);
    } else setCategories([]);
  };

  const loadItems = async () => {
    const res = await fetch(`${baseUrl}/stores/${storeId}/items`, {
      headers: authHeader,
    });
    const data = await res.json();
    if (data.documents) {
      setItems(
        data.documents.map((doc) => ({
          id: doc.name.split('/').pop(),
          name: doc.fields.name.stringValue,
          price:
            doc.fields.price?.doubleValue ??
            doc.fields.price?.integerValue ??
            0,
          category: doc.fields.category.stringValue,
          options: parseOptionsField(doc.fields),
          available: doc.fields.available?.booleanValue !== false,
        }))
      );
    } else setItems([]);
  };

  useEffect(() => {
    loadCategories();
    loadItems();
  }, []);

  // -------- Create Category (με order)
  const addCategory = async () => {
    const name = newCategory.trim();
    if (!name) return;

    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      alert('Υπάρχει ήδη κατηγορία με αυτό το όνομα.');
      return;
    }

    // Αν δεν δοθεί order, μπαίνει στο τέλος
    const maxOrder = categories.reduce((m, c) => Math.max(m, c.order ?? 0), 0);
    const parsed = parseInt(newCategoryOrder, 10);
    const orderToSave = Number.isFinite(parsed) ? parsed : maxOrder + 1;

    try {
      await fetch(`${baseUrl}/stores/${storeId}/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({
          fields: {
            name: { stringValue: name },
            order: { integerValue: String(orderToSave) },
          },
        }),
      });

      setNewCategory('');
      setNewCategoryOrder('');
      setCategoryModalVisible(false);
      loadCategories();
    } catch (e) {
      console.warn('addCategory error', e);
      alert('Σφάλμα κατά την αποθήκευση');
    }
  };

  // -------- Create Item (με options: [{label, price}])
  const addOptionToNewItem = () => {
    const label = newOptLabel.trim();
    const price = parseFloat(newOptPrice);
    if (!label) return;
    setNewItemOptionsList((prev) => [
      ...prev,
      { label, price: Number.isNaN(price) ? 0 : price },
    ]);
    setNewOptLabel('');
    setNewOptPrice('');
  };
  const removeOptionFromNewItem = (label) => {
    setNewItemOptionsList((prev) => prev.filter((o) => o.label !== label));
  };

  const addItem = async () => {
    if (!selectedCategory || !newItemName.trim() || !newItemPrice.trim())
      return;

    const price = parseFloat(newItemPrice);
    const optionsValues =
      newItemOptionsList.length > 0
        ? newItemOptionsList.map((o) => ({
            mapValue: {
              fields: {
                label: { stringValue: o.label },
                price: { doubleValue: o.price || 0 },
              },
            },
          }))
        : [];

    await fetch(`${baseUrl}/stores/${storeId}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader },
      body: JSON.stringify({
        fields: {
          name: { stringValue: newItemName.trim() },
          price: { doubleValue: Number.isNaN(price) ? 0 : price },
          category: { stringValue: selectedCategory.name },
          options: { arrayValue: { values: optionsValues } },
          available: { booleanValue: true },
        },
      }),
    });

    setNewItemName('');
    setNewItemPrice('');
    setSelectedCategory(null);
    setNewItemOptionsList([]);
    setItemModalVisible(false);
    loadItems();
  };

  // -------- Delete
  const deleteCategory = async (category) => {
    const related = items.filter((i) => i.category === category.name);
    for (let it of related) {
      await fetch(`${baseUrl}/stores/${storeId}/items/${it.id}`, {
        method: 'DELETE',
        headers: authHeader,
      });
    }
    await fetch(`${baseUrl}/stores/${storeId}/categories/${category.id}`, {
      method: 'DELETE',
      headers: authHeader,
    });
    loadCategories();
    loadItems();
  };

  const deleteItem = async (item) => {
    await fetch(`${baseUrl}/stores/${storeId}/items/${item.id}`, {
      method: 'DELETE',
      headers: authHeader,
    });
    loadItems();
  };

  const confirmDelete = async () => {
    if (deleteTarget?.type === 'category') await deleteCategory(deleteTarget);
    else if (deleteTarget?.type === 'item') await deleteItem(deleteTarget);
    setDeleteTarget(null);
    setConfirmVisible(false);
  };

  // -------- Edit Item (με options+price)
  const openEditItem = (item) => {
    setEditItem(item);
    setDraftName(item.name);
    setDraftPrice(String(item.price ?? ''));
    setDraftOptions([...item.options]);
    setDraftNewOptLabel('');
    setDraftNewOptPrice('');
    setDraftAvailable(item.available !== false);
    setEditVisible(true);
  };

  const removeDraftOption = (label) => {
    setDraftOptions((prev) => prev.filter((o) => o.label !== label));
  };
  const addDraftOption = () => {
    const label = draftNewOptLabel.trim();
    const price = parseFloat(draftNewOptPrice);
    if (!label) return;
    if (draftOptions.some((o) => o.label.toLowerCase() === label.toLowerCase()))
      return;
    setDraftOptions((prev) => [
      ...prev,
      { label, price: Number.isNaN(price) ? 0 : price },
    ]);
    setDraftNewOptLabel('');
    setDraftNewOptPrice('');
  };

  const saveEditedItem = async () => {
    if (!editItem) return;

    const fields = {};
    const masks = [];

    if (draftName.trim() !== editItem.name) {
      fields.name = { stringValue: draftName.trim() };
      masks.push('name');
    }
    const numPrice = parseFloat(draftPrice);
    if (!Number.isNaN(numPrice) && numPrice !== editItem.price) {
      fields.price = { doubleValue: numPrice };
      masks.push('price');
    }

    fields.options = {
      arrayValue: {
        values:
          draftOptions.length > 0
            ? draftOptions.map((o) => ({
                mapValue: {
                  fields: {
                    label: { stringValue: o.label },
                    price: { doubleValue: o.price || 0 },
                  },
                },
              }))
            : [],
      },
    };
    masks.push('options');

    // ΝΕΟ: available
    if ((editItem.available !== false) !== draftAvailable) {
      fields.available = { booleanValue: draftAvailable };
      masks.push('available');
    }

    if (masks.length === 0) {
      setEditVisible(false);
      return;
    }

    const params = masks
      .map((m) => `updateMask.fieldPaths=${encodeURIComponent(m)}`)
      .join('&');

    await fetch(`${baseUrl}/stores/${storeId}/items/${editItem.id}?${params}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeader },
      body: JSON.stringify({ fields }),
    });

    setEditVisible(false);
    setEditItem(null);
    loadItems();
  };

  // -------- Edit Category (rename + order)
  const openEditCategory = (category) => {
    setEditCategory(category); // {id, name, order}
    setDraftCategoryName(category.name);
    setDraftCategoryOrder(String(category.order ?? 0));
    setEditCatVisible(true);
  };

  const saveEditedCategory = async () => {
    const nextName = draftCategoryName.trim();
    if (!nextName) return;

    if (
      categories.some(
        (c) =>
          c.id !== editCategory.id &&
          c.name.toLowerCase() === nextName.toLowerCase()
      )
    ) {
      alert('Υπάρχει ήδη κατηγορία με αυτό το όνομα.');
      return;
    }

    const parsedOrder = parseInt(draftCategoryOrder, 10);
    const nextOrder = Number.isFinite(parsedOrder)
      ? parsedOrder
      : editCategory.order ?? 0;

    const masks = [];
    const fields = {};

    if (nextName !== editCategory.name) {
      fields.name = { stringValue: nextName };
      masks.push('name');
    }
    if (nextOrder !== (editCategory.order ?? 0)) {
      fields.order = { integerValue: String(nextOrder) };
      masks.push('order');
    }

    if (masks.length > 0) {
      const qs = masks
        .map((m) => `updateMask.fieldPaths=${encodeURIComponent(m)}`)
        .join('&');
      await fetch(
        `${baseUrl}/stores/${storeId}/categories/${editCategory.id}?${qs}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          body: JSON.stringify({ fields }),
        }
      );
    }

    // Αν μετονομάστηκε, ενημέρωσε και τα items που είχαν την παλιά κατηγορία
    if (nextName !== editCategory.name) {
      const affected = items.filter((it) => it.category === editCategory.name);
      for (let it of affected) {
        await fetch(
          `${baseUrl}/stores/${storeId}/items/${it.id}?updateMask.fieldPaths=category`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', ...authHeader },
            body: JSON.stringify({
              fields: { category: { stringValue: nextName } },
            }),
          }
        );
      }
    }

    setEditCatVisible(false);
    setEditCategory(null);
    await Promise.all([loadCategories(), loadItems()]);
  };

  return (
    <View style={{ flex: 1, padding: 20, backgroundColor: '#fff' }}>
      {role === 'owner' && (
        <>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => setCategoryModalVisible(true)}>
            <Text style={styles.menuButtonText}>+ Add Category</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => setItemModalVisible(true)}>
            <Text style={styles.menuButtonText}>+ Add Item</Text>
          </TouchableOpacity>
        </>
      )}

      <FlatList
        data={categories}
        keyExtractor={(item) => item.id}
        renderItem={({ item: category }) => (
          <View style={{ marginVertical: 10 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}>
              <TouchableOpacity
                onPress={() => openEditCategory(category)}
                style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: 'bold' }}>
                  {category.name}{' '}
                  <Text style={{ color: '#999', fontSize: 12 }}>
                    (#{category.order})
                  </Text>
                </Text>
              </TouchableOpacity>
              {role === 'owner' && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 16,
                  }}>
                  <TouchableOpacity onPress={() => openEditCategory(category)}>
                    <MaterialCommunityIcons
                      name="pencil"
                      size={22}
                      color="#333"
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      setDeleteTarget({ ...category, type: 'category' });
                      setConfirmVisible(true);
                    }}>
                    <MaterialCommunityIcons
                      name="delete"
                      size={22}
                      color="red"
                    />
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {items
              .filter((i) => i.category === category.name)
              .map((i) => (
                <View
                  key={i.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginLeft: 15,
                    paddingVertical: 6,
                  }}>
                  <TouchableOpacity
                    onPress={() => openEditItem(i)}
                    style={{ flex: 1 }}>
                    <Text style={{ opacity: i.available ? 1 : 0.5 }}>
                      - {i.name} ({i.price}€)
                      {!i.available && ' — (Μη διαθέσιμο)'}
                    </Text>
                  </TouchableOpacity>
                  {role === 'owner' && (
                    <TouchableOpacity
                      onPress={() => {
                        setDeleteTarget({ ...i, type: 'item' });
                        setConfirmVisible(true);
                      }}>
                      <MaterialCommunityIcons
                        name="delete"
                        size={18}
                        color="red"
                      />
                    </TouchableOpacity>
                  )}
                </View>
              ))}
          </View>
        )}
      />

      {/* Add Category */}
      <Modal visible={categoryModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={{ fontSize: 18, marginBottom: 10 }}>
              Νέα Κατηγορία
            </Text>
            <TextInput
              placeholder="Όνομα κατηγορίας"
              value={newCategory}
              onChangeText={setNewCategory}
              style={styles.input}
            />
            {/* Θέση (προαιρετικό) */}
            <TextInput
              placeholder="Θέση (π.χ. 1, 2, 3...)"
              value={newCategoryOrder}
              onChangeText={setNewCategoryOrder}
              style={styles.input}
              keyboardType="numeric"
            />

            <TouchableOpacity
              style={styles.confirmButton}
              onPress={addCategory}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>
                Προσθήκη
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: 'gray' }]}
              onPress={() => setCategoryModalVisible(false)}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>Άκυρο</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Add Item (options label+price) */}
      <Modal visible={itemModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { width: 340 }]}>
            <Text style={{ fontSize: 18, marginBottom: 10 }}>Νέο Προϊόν</Text>

            <Text style={{ marginBottom: 5 }}>Κατηγορία:</Text>
            <FlatList
              data={categories}
              keyExtractor={(c) => c.id}
              horizontal
              renderItem={({ item: c }) => (
                <TouchableOpacity
                  style={[
                    styles.categorySelect,
                    selectedCategory?.id === c.id && {
                      backgroundColor: '#e91e63',
                    },
                  ]}
                  onPress={() => setSelectedCategory(c)}>
                  <Text
                    style={{
                      color: selectedCategory?.id === c.id ? 'white' : 'black',
                      fontWeight: '600',
                    }}>
                    {c.name}
                  </Text>
                </TouchableOpacity>
              )}
            />

            <TextInput
              placeholder="Όνομα προϊόντος"
              value={newItemName}
              onChangeText={setNewItemName}
              style={styles.input}
            />
            <TextInput
              placeholder="Τιμή"
              value={newItemPrice}
              onChangeText={setNewItemPrice}
              style={styles.input}
              keyboardType="numeric"
            />

            <Text style={{ alignSelf: 'flex-start', marginTop: 8 }}>
              Επιλογές προϊόντος:
            </Text>
            {newItemOptionsList.length === 0 ? (
              <Text style={{ color: '#777', alignSelf: 'flex-start' }}>
                (καμία επιλογή ακόμη)
              </Text>
            ) : (
              <View style={{ alignSelf: 'stretch', marginTop: 6 }}>
                {newItemOptionsList.map((o) => (
                  <View
                    key={o.label}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      marginBottom: 4,
                    }}>
                    <Text>
                      {o.label} (+{(o.price || 0).toFixed(2)}€)
                    </Text>
                    <TouchableOpacity
                      onPress={() => removeOptionFromNewItem(o.label)}>
                      <MaterialCommunityIcons
                        name="delete"
                        size={18}
                        color="red"
                      />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            <View
              style={{
                flexDirection: 'row',
                gap: 8,
                width: '100%',
                marginTop: 8,
              }}>
              <TextInput
                placeholder="Όνομα επιλογής (π.χ. μέτριος)"
                value={newOptLabel}
                onChangeText={setNewOptLabel}
                style={[styles.input, { flex: 1, marginVertical: 0 }]}
              />
              <TextInput
                placeholder="Τιμή"
                value={newOptPrice}
                onChangeText={setNewOptPrice}
                style={[styles.input, { width: 90, marginVertical: 0 }]}
                keyboardType="numeric"
              />
            </View>
            <TouchableOpacity
              style={[styles.confirmButton, { marginTop: 10 }]}
              onPress={addOptionToNewItem}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>
                + Προσθήκη Επιλογής
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: '#4CAF50' }]}
              onPress={addItem}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>
                Προσθήκη
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: 'gray' }]}
              onPress={() => setItemModalVisible(false)}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>Άκυρο</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Confirm Delete */}
      <Modal visible={confirmVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text
              style={{ fontSize: 16, marginBottom: 20, textAlign: 'center' }}>
              Είστε σίγουροι ότι θέλετε να διαγράψετε{' '}
              {deleteTarget?.type === 'category'
                ? `την κατηγορία "${deleteTarget?.name}" και όλα τα προϊόντα της;`
                : `το προϊόν "${deleteTarget?.name}";`}
            </Text>
            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: 'red' }]}
              onPress={confirmDelete}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>
                Διαγραφή
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: 'gray' }]}
              onPress={() => setConfirmVisible(false)}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>
                Ακύρωση
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Edit Item */}
      <Modal visible={editVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { width: 340 }]}>
            <Text style={{ fontSize: 18, marginBottom: 10 }}>
              Επεξεργασία Προϊόντος
            </Text>

            <TextInput
              placeholder="Όνομα προϊόντος"
              value={draftName}
              onChangeText={setDraftName}
              style={styles.input}
            />
            <TextInput
              placeholder="Τιμή"
              value={draftPrice}
              onChangeText={setDraftPrice}
              style={styles.input}
              keyboardType="numeric"
            />

            <Text
              style={{
                alignSelf: 'flex-start',
                marginTop: 8,
                marginBottom: 6,
              }}>
              Επιλογές (με τιμή):
            </Text>
            <View style={{ alignSelf: 'stretch' }}>
              {draftOptions.length === 0 ? (
                <Text style={{ color: '#777' }}>(καμία επιλογή)</Text>
              ) : (
                draftOptions.map((o) => (
                  <View
                    key={o.label}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      marginBottom: 6,
                    }}>
                    <Text>
                      {o.label} (+{(o.price || 0).toFixed(2)}€)
                    </Text>
                    <TouchableOpacity
                      onPress={() => removeDraftOption(o.label)}>
                      <MaterialCommunityIcons
                        name="delete"
                        size={18}
                        color="red"
                      />
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>

            <View
              style={{
                flexDirection: 'row',
                gap: 8,
                width: '100%',
                marginTop: 8,
              }}>
              <TextInput
                placeholder="Νέα επιλογή"
                value={draftNewOptLabel}
                onChangeText={setDraftNewOptLabel}
                style={[styles.input, { flex: 1, marginVertical: 0 }]}
              />
              <TextInput
                placeholder="Τιμή"
                value={draftNewOptPrice}
                onChangeText={setDraftNewOptPrice}
                style={[styles.input, { width: 90, marginVertical: 0 }]}
                keyboardType="numeric"
              />
            </View>
            <View style={{ alignSelf: 'stretch', marginTop: 10 }}>
              <Text style={{ marginBottom: 6 }}>
                Κατάσταση: {draftAvailable ? 'Διαθέσιμο' : 'Μη διαθέσιμο'}
              </Text>
            </View>
            {role === 'owner' && (
              <TouchableOpacity
                style={[styles.confirmButton, { marginTop: 8 }]}
                onPress={addDraftOption}>
                <Text style={{ color: 'white', fontWeight: 'bold' }}>
                  + Προσθήκη Επιλογής
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: '#4CAF50' }]}
              onPress={saveEditedItem}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>
                Αποθήκευση
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setDraftAvailable((v) => !v)}
              style={[
                styles.confirmButton,
                { backgroundColor: draftAvailable ? '#9E9E9E' : '#4CAF50' },
              ]}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>
                {draftAvailable ? 'Μη Διαθέσιμο' : 'Κάνε Διαθέσιμο'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: 'gray' }]}
              onPress={() => setEditVisible(false)}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>
                Κλείσιμο
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Edit Category (name + order) */}
      {role === 'owner' && (
        <Modal visible={editCatVisible} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={[styles.modalBox, { width: 320 }]}>
              <Text style={{ fontSize: 18, marginBottom: 10 }}>
                Μετονομασία Κατηγορίας
              </Text>
              <TextInput
                placeholder="Νέο όνομα κατηγορίας"
                value={draftCategoryName}
                onChangeText={setDraftCategoryName}
                style={styles.input}
              />
              {/* Θέση */}
              <TextInput
                placeholder="Θέση (αριθμός)"
                value={draftCategoryOrder}
                onChangeText={setDraftCategoryOrder}
                style={styles.input}
                keyboardType="numeric"
              />
              <TouchableOpacity
                style={[styles.confirmButton, { backgroundColor: '#4CAF50' }]}
                onPress={saveEditedCategory}>
                <Text style={{ color: 'white', fontWeight: 'bold' }}>
                  Αποθήκευση
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmButton, { backgroundColor: 'gray' }]}
                onPress={() => setEditCatVisible(false)}>
                <Text style={{ color: 'white', fontWeight: 'bold' }}>
                  Άκυρο
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

