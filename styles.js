// styles.js
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 📌 Γενικά
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  screenContainer: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 24,
  },

  optionButton:{
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#eee',
    borderRadius: 12,
    marginBottom: 12,
    alignItems: 'center',
    elevation: 1,
  },
  optionText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
  },

  // 📌 Πληροφορίες (GeneralScreen)
  infoBox: { marginBottom: 20 },
  infoText: { fontSize: 18, marginBottom: 6, color: '#333' },
  infoBold: { fontWeight: 'bold' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  codeLabel: { fontSize: 16, marginBottom: 4 },
  codeExpiry: { color: '#555' },
  noCodeText: { marginBottom: 12, color: '#777' },
  label: { marginBottom: 6, fontSize: 16 },
  durationRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 14,
  },
  durationBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },

  // 📌 Κουμπιά
  addButton: {
    backgroundColor: '#e91e63',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    marginVertical: 5,
    elevation: 2,
  },
  confirmButton: {
    marginTop: 20,
    backgroundColor: '#e91e63',
    paddingVertical: 12,
    borderRadius: 12,
    width: '80%',
    alignSelf:'center',
    alignItems: 'center',
    elevation: 2,
  },
  confirmBtnText: {
    color: 'white',
    fontWeight: 'bold',
  },
  menuButton: {
    backgroundColor: '#e91e63',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 15,
    elevation: 2,
  },
  menuButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },

  // 📌 Tables grid
  tableBox: {
    flex: 1,
    backgroundColor: '#fff',
    margin: 5,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    elevation: 2,
    minWidth: 60,
  },
  tableText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#444',
  },

  // 📌 Modal
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalBox: {
    backgroundColor: 'white',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    width: 320,
    elevation: 5,
  },

  // 📌 Modal Confirm (για GeneralScreen)
  modalConfirmOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalConfirmBox: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    width: 320,
  },
  modalConfirmBtn: {
    padding: 12,
    borderRadius: 10,
    marginTop: 10,
    alignItems: 'center',
  },
  modalConfirmBtnTxt: {
    color: 'white',
    fontWeight: 'bold',
  },

  // 📌 Counter κουμπιά (ποσότητα)
  counterButton: {
    backgroundColor: '#eee',
    padding: 10,
    borderRadius: 8,
    marginHorizontal: 4,
  },

  // 📌 Inputs
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    padding: 10,
    marginVertical: 8,
    width: '80%',
    backgroundColor: '#fafafa',
  },

  // 📌 Επιλογές (categories)
  categorySelect: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
    marginBottom: 10,
    backgroundColor: '#fff',
  },

  // 📌 Onboarding (obStyles)
  obCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  obH1: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 12,
  },
  obInput: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 10,
    width: '80%',
    marginBottom: 12,
  },
  obBtn: {
    backgroundColor: '#e91e63',
    padding: 12,
    borderRadius: 10,
    width: '80%',
    alignItems: 'center',
    marginBottom: 6,
  },
  obBtnTxt: {
    color: '#fff',
    fontWeight: '700',
  },
});
