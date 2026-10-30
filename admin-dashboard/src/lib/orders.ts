import { 
  collection, 
  doc, 
  setDoc, 
  query, 
  orderBy, 
  limit, 
  onSnapshot, 
  updateDoc, 
  deleteDoc,
  runTransaction,
  where,
  getDocs
} from 'firebase/firestore';
import { auth, db, waitForAuth } from './firebase';
import { Order, OrderStatus } from '../types';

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
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function createOrder(orderData: Omit<Order, 'id' | 'orderNumber' | 'createdAt' | 'updatedAt'>) {
  const path = 'orders';
  try {
    // Explicitly wait for auth to be ready and non-null before transaction
    await waitForAuth();
    
    return await runTransaction(db, async (transaction) => {
      const counterDocRef = doc(db, 'counters', 'orderCounter');
      const counterDoc = await transaction.get(counterDocRef);
      
      let nextNumber = 1;
      if (counterDoc.exists()) {
        nextNumber = (counterDoc.data().count || 0) + 1;
      }
      
      const orderId = `SW-${nextNumber.toString().padStart(4, '0')}`;
      const newOrderRef = doc(db, 'orders', orderId);
      
      const timestamp = Date.now();
      const fullOrder: Order = {
        ...orderData,
        id: orderId,
        orderNumber: nextNumber,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      
      transaction.set(newOrderRef, fullOrder);
      transaction.set(counterDocRef, { count: nextNumber }, { merge: true });
      
      return fullOrder;
    });
  } catch (error: any) {
    // Wrap in a more user-friendly message for the toast if it's a specific Firestore error
    if (error?.code === 'failed-precondition' || error?.code === 'aborted') {
      throw new Error('Order creation failed due to a temporary server issue. Please try again.');
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateOrderStatus(orderId: string, status: OrderStatus) {
  const path = `orders/${orderId}`;
  try {
    const orderRef = doc(db, 'orders', orderId);
    await updateDoc(orderRef, {
      status,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOrder(orderId: string, orderData: Partial<Order>) {
  const path = `orders/${orderId}`;
  try {
    const orderRef = doc(db, 'orders', orderId);
    await updateDoc(orderRef, {
      ...orderData,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrder(orderId: string) {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getOrdersByPhone(phone: string): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, 'orders'), where('phone', '==', phone), orderBy('createdAt', 'desc'), limit(5));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as Order);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return [];
  }
}

export function subscribeToOrders(callback: (orders: Order[]) => void) {
  let unsubscribe: (() => void) | null = null;
  let isCancelled = false;

  waitForAuth().then(() => {
    if (isCancelled) return;
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    unsubscribe = onSnapshot(q, (snapshot) => {
      const orders = snapshot.docs.map(doc => doc.data() as Order);
      callback(orders);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    });
  }).catch(err => {
    console.error('Failed to subscribe to orders:', err);
  });

  return () => {
    isCancelled = true;
    if (unsubscribe) unsubscribe();
  };
}
