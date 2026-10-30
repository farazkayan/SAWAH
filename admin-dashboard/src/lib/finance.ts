import { 
  collection, 
  doc, 
  setDoc, 
  query, 
  orderBy, 
  onSnapshot, 
  deleteDoc,
  addDoc,
  where,
  getDocs,
  Timestamp
} from 'firebase/firestore';
import { auth, db, waitForAuth } from './firebase';
import { FinanceEntry, DistributionRecord } from '../types';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function addFinanceEntry(type: 'reinvestments' | 'withdrawals' | 'investments', data: Omit<FinanceEntry, 'id' | 'date' | 'createdBy'>) {
  const path = `finance/${type}`;
  try {
    await waitForAuth();
    // Filter out undefined fields to prevent Firestore errors
    const cleanData = Object.entries(data).reduce((acc, [key, value]) => {
      if (value !== undefined) {
        acc[key] = (value as any);
      }
      return acc;
    }, {} as Record<string, any>);

    const colRef = collection(db, 'finance', type, 'entries');
    const docRef = await addDoc(colRef, {
      ...cleanData,
      date: Date.now(),
      createdBy: auth.currentUser?.email || 'System'
    });
    
    // Update the ID in the doc
    await setDoc(docRef, { id: docRef.id }, { merge: true });
    
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFinanceEntry(type: 'reinvestments' | 'withdrawals' | 'investments', id: string) {
  const path = `finance/${type}/${id}`;
  try {
    await waitForAuth();
    await deleteDoc(doc(db, 'finance', type, 'entries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToFinanceEntries(type: 'reinvestments' | 'withdrawals' | 'investments', callback: (entries: FinanceEntry[]) => void) {
  const path = `finance/${type}/entries`;
  let unsubscribe: (() => void) | null = null;
  let isCancelled = false;

  waitForAuth().then(() => {
    if (isCancelled) return;
    const q = query(collection(db, 'finance', type, 'entries'), orderBy('date', 'desc'));
    unsubscribe = onSnapshot(q, (snapshot) => {
      const entries = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }) as FinanceEntry);
      callback(entries);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    });
  }).catch(err => {
    console.error(`Failed to subscribe to ${type}:`, err);
  });

  return () => {
    isCancelled = true;
    if (unsubscribe) unsubscribe();
  };
}

export async function logDistribution(data: Omit<DistributionRecord, 'id' | 'date' | 'createdBy'>) {
  const path = 'finance/distributions';
  try {
    await waitForAuth();
    // Filter out undefined fields to prevent Firestore errors
    const cleanData = Object.entries(data).reduce((acc, [key, value]) => {
      if (value !== undefined) {
        acc[key] = (value as any);
      }
      return acc;
    }, {} as Record<string, any>);

    const colRef = collection(db, 'finance', 'distributions', 'records');
    const docRef = await addDoc(colRef, {
      ...cleanData,
      date: Date.now(),
      createdBy: auth.currentUser?.email || 'System'
    });
    
    await setDoc(docRef, { id: docRef.id }, { merge: true });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToDistributions(callback: (records: DistributionRecord[]) => void) {
  const path = 'finance/distributions/records';
  let unsubscribe: (() => void) | null = null;
  let isCancelled = false;

  waitForAuth().then(() => {
    if (isCancelled) return;
    const q = query(collection(db, 'finance', 'distributions', 'records'), orderBy('date', 'desc'));
    unsubscribe = onSnapshot(q, (snapshot) => {
      const records = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }) as DistributionRecord);
      callback(records);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    });
  }).catch(err => {
    console.error('Failed to subscribe to distributions:', err);
  });

  return () => {
    isCancelled = true;
    if (unsubscribe) unsubscribe();
  };
}
