
import React, { useState, useEffect } from 'react';
import { db } from '../services/firebase';
import { collection, query, orderBy, getDocs, deleteDoc, doc, serverTimestamp, runTransaction } from 'firebase/firestore';
import type { DeletedGuest, House } from '../types';
import { ArrowLeftIcon, ArrowPathIcon, TrashIcon, ArchiveBoxIcon } from './icons';
import { streetLabel } from '../services/streets';
import { showToast } from '../services/toast';


export const RecycleBin: React.FC<{ onBack: () => void }> = ({ onBack }) => {
    const [deletedGuests, setDeletedGuests] = useState<(DeletedGuest & { docId: string })[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchDeletedGuests = async () => {
        setLoading(true);
        try {
            const q = query(collection(db, 'deleted_guests'), orderBy('deletedAt', 'desc'));
            const snapshot = await getDocs(q);
            const data = snapshot.docs.map(doc => ({
                docId: doc.id,
                ...doc.data()
            } as DeletedGuest & { docId: string }));
            setDeletedGuests(data);
        } catch (error) {
            console.error("Error fetching deleted guests:", error);
            showToast("휴지통 데이터를 불러오는 중 오류가 발생했습니다.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDeletedGuests();
    }, []);

    const handleRestore = async (item: DeletedGuest & { docId: string }) => {
        if (!confirm(`${item.guestName}님을 복원하시겠습니까?`)) return;

        try {
            // 서버의 최신 주택 문서를 트랜잭션으로 읽어 게스트를 추가 (동시 수정 시 데이터 손실 방지)
            const houseRef = doc(db, 'houses', item.originalHouseId);
            const trashRef = doc(db, 'deleted_guests', item.docId);

            const restored = await runTransaction(db, async (transaction) => {
                const houseSnap = await transaction.get(houseRef);
                if (!houseSnap.exists()) return false;

                const houseData = houseSnap.data() as House;
                // Reconstruct guest object (remove deletion metadata)
                const restoredGuest: any = { ...item };
                delete restoredGuest.originalHouseId;
                delete restoredGuest.originalHouseStreet;
                delete restoredGuest.originalHouseNumber;
                delete restoredGuest.deletedAt;
                delete restoredGuest.docId;

                const currentGuests = houseData.guests || [];
                const alreadyThere = currentGuests.some(g => g.id === restoredGuest.id);

                transaction.update(houseRef, {
                    guests: alreadyThere ? currentGuests : [...currentGuests, restoredGuest],
                    hasUnreadChanges: true,
                    lastUpdated: serverTimestamp()
                });
                transaction.delete(trashRef);
                return true;
            });

            if (!restored) {
                showToast("원래 배정되었던 주택을 찾을 수 없습니다. (데이터가 삭제됨)");
                return;
            }
            
            setDeletedGuests(prev => prev.filter(g => g.docId !== item.docId));
            showToast("복원되었습니다.");
        } catch (error) {
            console.error("Error restoring guest:", error);
            showToast("복원 중 오류가 발생했습니다.");
        }
    };

    const handlePermanentDelete = async (docId: string) => {
        if (!confirm("정말로 영구 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.")) return;

        try {
            await deleteDoc(doc(db, 'deleted_guests', docId));
            setDeletedGuests(prev => prev.filter(g => g.docId !== docId));
        } catch (error) {
            console.error("Error deleting permanent:", error);
            showToast("삭제 중 오류가 발생했습니다.");
        }
    };

    const formatDate = (timestamp: any) => {
        if (!timestamp) return '-';
        const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
        return date.toLocaleString();
    };

    return (
        <div className="h-full flex flex-col bg-gray-50">
            <header className="flex items-center gap-4 mb-4 px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 lg:pt-8 bg-white border-b border-gray-200 sticky top-0 z-20 pb-4 shadow-sm shrink-0">
                <button
                    onClick={onBack}
                    className="p-2 text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-100 transition-colors"
                >
                    <ArrowLeftIcon className="w-6 h-6" />
                </button>
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <ArchiveBoxIcon className="w-6 h-6 text-gray-600"/>
                        휴지통 (Papelera)
                    </h2>
                    <p className="text-sm text-gray-500">삭제된 게스트 정보를 복원하거나 영구 삭제합니다.</p>
                </div>
            </header>

            <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 pb-10">
                {loading ? (
                    <div className="text-center py-20 text-gray-500">로딩 중...</div>
                ) : deletedGuests.length === 0 ? (
                    <div className="text-center py-20 text-gray-400 flex flex-col items-center">
                        <ArchiveBoxIcon className="w-16 h-16 mb-4 opacity-30" />
                        <p>휴지통이 비어있습니다.</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {deletedGuests.map((guest) => (
                            <div key={guest.docId} className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <h3 className="font-bold text-lg text-gray-800">{guest.guestName}</h3>
                                        {guest.guestCompany && <span className="text-sm text-gray-500">({guest.guestCompany})</span>}
                                    </div>
                                    <div className="text-sm text-gray-600 space-y-0.5">
                                        <p>
                                            <span className="font-semibold text-gray-500">원래 위치:</span> {streetLabel(guest.originalHouseStreet)} {guest.originalHouseNumber}
                                        </p>
                                        <p>
                                            <span className="font-semibold text-gray-500">삭제 일시:</span> {formatDate(guest.deletedAt)}
                                        </p>
                                        <p className="text-xs text-gray-400">
                                            체크인: {guest.checkInDate}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex gap-2 justify-end">
                                    <button 
                                        onClick={() => handleRestore(guest)}
                                        className="flex items-center gap-1.5 bg-green-50 text-green-700 border border-green-200 px-3 py-2 rounded-lg text-sm font-bold hover:bg-green-100 transition-colors"
                                    >
                                        <ArrowPathIcon className="w-4 h-4" /> 복원
                                    </button>
                                    <button 
                                        onClick={() => handlePermanentDelete(guest.docId)}
                                        className="flex items-center gap-1.5 bg-red-50 text-red-700 border border-red-200 px-3 py-2 rounded-lg text-sm font-bold hover:bg-red-100 transition-colors"
                                    >
                                        <TrashIcon className="w-4 h-4" /> 영구 삭제
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};
