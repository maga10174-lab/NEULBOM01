
import React, { useState, useEffect, useRef, useMemo } from 'react';
import type { Car, CarStatus, House } from '../types';
import { Modal } from './Modal';
import { PencilIcon, TrashIcon, ArrowLeftIcon, CarIcon, CameraIcon, PhotoIcon, ArrowUpTrayIcon, UserIcon, HomeModernIcon } from './icons';
import { streetLabel } from '../services/streets';
import { showToast } from '../services/toast';
import { isCheckedInNow } from '../services/checkin';

interface CarManagementProps {
    cars: Car[];
    houses: House[];
    addCar: (car: Omit<Car, 'id'>, imageFile?: File) => Promise<void>;
    updateCar: (id: string, car: Partial<Omit<Car, 'id'>>, imageFile?: File) => Promise<void>;
    deleteCar: (id: string) => Promise<void>;
    updateHouse: (houseId: string, updatedData: Partial<Omit<House, 'id'>>) => void;
    onBack: () => void;
    registerBackHandler?: (handler: () => boolean) => void;
    unregisterBackHandler?: () => void;
}

const statusMap: Record<CarStatus, { text: string; color: string }> = {
    available: { text: '렌트 가능 (Disponible)', color: 'bg-green-100 text-green-800' },
    rented: { text: '사용 중 (Ocupado)', color: 'bg-yellow-100 text-yellow-800' },
    maintenance: { text: '정비 중 (Mantenimiento)', color: 'bg-gray-200 text-gray-800' },
};


const compressImage = (file: File): Promise<File> => {
    return new Promise((resolve, reject) => {
        const MAX_WIDTH = 1920;
        const MAX_HEIGHT = 1080;
        const quality = 0.7;
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target?.result as string;
            img.onload = () => {
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }
                }

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    return reject(new Error('Failed to get canvas context'));
                }
                ctx.drawImage(img, 0, 0, width, height);
                canvas.toBlob(
                    (blob) => {
                        if (blob) {
                            resolve(new File([blob], file.name, {
                                type: 'image/jpeg',
                                lastModified: Date.now(),
                            }));
                        } else {
                            reject(new Error('Canvas to Blob conversion failed'));
                        }
                    },
                    'image/jpeg',
                    quality
                );
            };
            img.onerror = (err) => reject(err);
        };
        reader.onerror = (err) => reject(err);
    });
};

const CarFormModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    onSave: (carData: Omit<Car, 'id'>, imageFile: File | null, selectedGuestInfo?: { houseId: string, guestId: string }) => void;
    carToEdit?: Car | null;
    houses: House[];
}> = ({ isOpen, onClose, onSave, carToEdit, houses }) => {
    const [formData, setFormData] = useState({
        model: '',
        plateNumber: '',
        status: 'available' as CarStatus,
        currentGuest: '',
        rentalDate: '',
        notes: '',
    });
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [selectedGuestInfo, setSelectedGuestInfo] = useState<{ houseId: string, guestId: string } | undefined>(undefined);
    const [isCompressing, setIsCompressing] = useState(false);
    
    const fileInputRef = useRef<HTMLInputElement>(null);

    // List of active guests
    const guestOptions = useMemo(() => {
        return houses.flatMap(h => h.guests
            .filter(g => isCheckedInNow(g))
            .map(g => ({
                ...g,
                houseStreet: streetLabel(h.street),
                houseNumber: h.number,
                houseId: h.id
            }))
        ).sort((a, b) => a.guestName.localeCompare(b.guestName));
    }, [houses]);

    useEffect(() => {
        if (isOpen) {
            if (carToEdit) {
                setFormData({
                    model: carToEdit.model,
                    plateNumber: carToEdit.plateNumber,
                    status: carToEdit.status,
                    currentGuest: carToEdit.currentGuest || '',
                    rentalDate: carToEdit.rentalDate || '',
                    notes: carToEdit.notes || '',
                });
                setImagePreview(carToEdit.imageUrl || null);
            } else {
                setFormData({ model: '', plateNumber: '', status: 'available', currentGuest: '', rentalDate: '', notes: '' });
                setImagePreview(null);
            }
            setImageFile(null);
            setSelectedGuestInfo(undefined);
            setIsCompressing(false);
        }
    }, [carToEdit, isOpen]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleGuestSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const value = e.target.value;
        if (value === "") {
            setFormData(prev => ({ ...prev, currentGuest: "" }));
            setSelectedGuestInfo(undefined);
        } else {
            const [houseId, guestId] = value.split('::');
            const guest = guestOptions.find(g => g.id === guestId && g.houseId === houseId);
            if (guest) {
                setFormData(prev => ({ ...prev, currentGuest: guest.guestName }));
                setSelectedGuestInfo({ houseId, guestId });
            }
        }
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setIsCompressing(true);
            try {
                const compressedFile = await compressImage(file);
                setImageFile(compressedFile);
                const previewUrl = URL.createObjectURL(compressedFile);
                setImagePreview(previewUrl);
            } catch (error) {
                console.error("Image compression failed:", error);
                showToast("이미지 처리 중 오류가 발생했습니다. (Error al procesar imagen)");
            } finally {
                setIsCompressing(false);
            }
        }
    };

    const triggerFileInput = (mode: 'file' | 'camera') => {
        if (fileInputRef.current) {
            // CRITICAL FIX: Reset the value so onChange fires even if the same file is selected again
            fileInputRef.current.value = '';
            
            if (mode === 'camera') {
                fileInputRef.current.setAttribute('capture', 'environment');
            } else {
                fileInputRef.current.removeAttribute('capture');
            }
            fileInputRef.current.click();
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave(formData, imageFile, selectedGuestInfo);
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={carToEdit ? '차량 정보 수정 (Editar)' : '새 차량 추가 (Nuevo Coche)'} size="md">
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700">차량 사진 (Foto)</label>
                    <div className="mt-1 flex items-center gap-4">
                        <div className="w-32 h-20 bg-gray-100 rounded-md flex items-center justify-center overflow-hidden border relative">
                            {isCompressing ? (
                                <div className="absolute inset-0 flex items-center justify-center bg-black/10">
                                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600"></div>
                                </div>
                            ) : imagePreview ? (
                                <img src={imagePreview} alt="차량 미리보기" className="w-full h-full object-cover" />
                            ) : (
                                <PhotoIcon className="w-10 h-10 text-gray-300" />
                            )}
                        </div>
                        <div className="flex-1 space-y-2">
                            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
                            <button type="button" disabled={isCompressing} onClick={() => triggerFileInput('file')} className="w-full flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white py-2 px-3 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:bg-gray-200">
                                <ArrowUpTrayIcon className="w-5 h-5"/> <span>{isCompressing ? '처리 중...' : '업로드 (Subir)'}</span>
                            </button>
                            <button type="button" disabled={isCompressing} onClick={() => triggerFileInput('camera')} className="w-full flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white py-2 px-3 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:bg-gray-200">
                                <CameraIcon className="w-5 h-5"/> <span>{isCompressing ? '처리 중...' : '촬영 (Cámara)'}</span>
                            </button>
                        </div>
                    </div>
                </div>
                <div>
                    <label htmlFor="model" className="block text-sm font-medium text-gray-700">모델명 (Modelo)</label>
                    <input type="text" name="model" id="model" value={formData.model} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" required />
                </div>
                <div>
                    <label htmlFor="plateNumber" className="block text-sm font-medium text-gray-700">차량 번호 (Placa)</label>
                    <input type="text" name="plateNumber" id="plateNumber" value={formData.plateNumber} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" required />
                </div>
                <div>
                    <label htmlFor="status" className="block text-sm font-medium text-gray-700">상태 (Estado)</label>
                    <select name="status" id="status" value={formData.status} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm">
                        <option value="available">렌트 가능 (Disponible)</option>
                        <option value="rented">사용 중 (Ocupado)</option>
                        <option value="maintenance">정비 중 (Mantenimiento)</option>
                    </select>
                </div>
                {formData.status === 'rented' && (
                    <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-200 space-y-3">
                        <div>
                            <label htmlFor="currentGuestSelect" className="block text-sm font-bold text-yellow-800 mb-1">이용 고객 선택 (Seleccionar Cliente)</label>
                            <select 
                                id="currentGuestSelect"
                                onChange={handleGuestSelectChange}
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500 p-2 text-sm"
                                defaultValue=""
                            >
                                <option value="">직접 입력 (Entrada manual)</option>
                                {guestOptions.map(g => (
                                    <option key={g.id} value={`${g.houseId}::${g.id}`}>
                                        {g.guestName} ({g.houseStreet} {g.houseNumber})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="currentGuest" className="block text-xs font-medium text-gray-600 mb-1">고객명 (Nombre)</label>
                            <input 
                                type="text" 
                                name="currentGuest" 
                                id="currentGuest" 
                                value={formData.currentGuest} 
                                onChange={handleChange} 
                                placeholder="고객명 입력" 
                                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500 p-2 text-sm" 
                            />
                        </div>
                        <div>
                            <label htmlFor="rentalDate" className="block text-sm font-medium text-gray-700">대여 시작일 (Fecha de inicio)</label>
                            <input type="date" name="rentalDate" id="rentalDate" value={formData.rentalDate} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500 p-2 text-sm" />
                        </div>
                    </div>
                )}
                <div>
                    <label htmlFor="notes" className="block text-sm font-medium text-gray-700">메모 (Nota)</label>
                    <textarea name="notes" id="notes" value={formData.notes} onChange={handleChange} rows={3} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm"></textarea>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t mt-4">
                    <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 bg-white py-2 px-4 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50">취소 (Cancelar)</button>
                    <button type="submit" disabled={isCompressing} className="rounded-lg border border-transparent bg-primary-600 py-2 px-4 text-sm font-medium text-white shadow-sm hover:bg-primary-700 disabled:bg-gray-400">
                        {isCompressing ? '사진 처리 중...' : '저장 (Guardar)'}
                    </button>
                </div>
            </form>
        </Modal>
    );
};

export const CarManagement: React.FC<CarManagementProps> = ({ cars, houses, addCar, updateCar, deleteCar, updateHouse, onBack, registerBackHandler, unregisterBackHandler }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [carToEdit, setCarToEdit] = useState<Car | null>(null);

    // Handle Back Button for Modal
    useEffect(() => {
        if (isModalOpen && registerBackHandler) {
            registerBackHandler(() => {
                handleCloseModal();
                return true;
            });
        } else if (unregisterBackHandler) {
            unregisterBackHandler();
        }
    }, [isModalOpen, registerBackHandler, unregisterBackHandler]);

    const handleOpenAddModal = () => {
        setCarToEdit(null);
        setIsModalOpen(true);
    };

    const handleOpenEditModal = (car: Car) => {
        setCarToEdit(car);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setCarToEdit(null);
    };

    const handleSaveCar = async (carData: Omit<Car, 'id'>, imageFile: File | null, selectedGuestInfo?: { houseId: string, guestId: string }) => {
        try {
            if (carToEdit) {
                await updateCar(carToEdit.id, carData, imageFile || undefined);
            } else {
                await addCar(carData, imageFile || undefined);
            }

            // Sync with Housing System if a guest was selected
            if (selectedGuestInfo && carData.status === 'rented') {
                const { houseId, guestId } = selectedGuestInfo;
                const house = houses.find(h => h.id === houseId);
                if (house) {
                    const updatedGuests = house.guests.map(g => {
                        if (g.id === guestId) {
                            return { ...g, rentalCar: carData.model }; // Update rental car info
                        }
                        return g;
                    });
                    updateHouse(houseId, { guests: updatedGuests });
                }
            }

            handleCloseModal();
        } catch (error) {
            console.error("Failed to save car:", error);
            showToast("차량 정보 저장 중 오류가 발생했습니다.");
        }
    };
    
    const handleDeleteCar = async (id: string) => {
        if (window.confirm("정말로 이 차량 정보를 삭제하시겠습니까? (Eliminar coche?)")) {
            try {
                await deleteCar(id);
            } catch (error) {
                console.error("Failed to delete car:", error);
                showToast("차량 정보 삭제 중 오류가 발생했습니다.");
            }
        }
    };

    // Helper to find house info for a rented car
    const getHouseInfoForCar = (car: Car) => {
        if (car.status !== 'rented' || !car.currentGuest) return null;
        
        // Find guest by name (Case sensitive match for now, could be improved)
        const foundHouse = houses.find(h => h.guests.some(g => g.guestName === car.currentGuest && isCheckedInNow(g)));
        
        if (foundHouse) {
            return `${streetLabel(foundHouse.street)} ${foundHouse.number}`;
        }
        return null;
    };

    return (
        <div className="space-y-6 h-full flex flex-col">
             <header className="flex items-center gap-4 mb-2 px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 lg:pt-8">
                <button
                    onClick={onBack}
                    className="p-2 text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-100"
                    aria-label="뒤로가기"
                >
                    <ArrowLeftIcon className="w-6 h-6" />
                </button>
                <h2 className="text-3xl font-bold text-gray-800">차량 렌탈 관리 (Gestión de Coches)</h2>
            </header>

            <div className="px-4 sm:px-6 lg:px-8">
                <button
                    onClick={handleOpenAddModal}
                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary-600 hover:bg-primary-700"
                >
                    + 새 차량 추가 (Agregar Coche)
                </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 pb-4">
                <div className="space-y-3">
                    {cars.length > 0 ? (
                        cars.map(car => {
                            const houseInfo = getHouseInfoForCar(car);
                            return (
                                <div key={car.id} className="bg-white p-4 rounded-lg shadow-sm border flex items-center gap-4">
                                    <div className="w-24 h-16 bg-gray-200 rounded-md flex-shrink-0 flex items-center justify-center overflow-hidden">
                                        {car.imageUrl ? (
                                            <img src={car.imageUrl} alt={car.model} className="w-full h-full object-cover" />
                                        ) : (
                                            <CarIcon className="w-8 h-8 text-gray-400" />
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-bold text-gray-800 truncate">{car.model} <span className="text-gray-500 font-normal">({car.plateNumber})</span></p>
                                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                                             <span className={`px-2 py-1 text-xs font-semibold rounded-full ${statusMap[car.status].color}`}>
                                                {statusMap[car.status].text}
                                            </span>
                                            {car.status === 'rented' && car.currentGuest && (
                                                <div className="flex items-center gap-1 text-sm text-gray-700">
                                                    <UserIcon className="w-3 h-3 text-gray-400" />
                                                    <span className="font-bold truncate max-w-[120px]">{car.currentGuest}</span>
                                                </div>
                                            )}
                                        </div>
                                        {houseInfo && (
                                            <div className="flex items-center gap-1 text-xs text-indigo-600 mt-1 font-medium bg-indigo-50 px-2 py-0.5 rounded w-fit">
                                                <HomeModernIcon className="w-3 h-3" />
                                                <span>{houseInfo}</span>
                                            </div>
                                        )}
                                        {car.rentalDate && car.status === 'rented' && (
                                            <p className="text-xs text-blue-600 mt-1">대여일: {car.rentalDate}</p>
                                        )}
                                        {car.notes && <p className="text-xs text-gray-500 mt-2 bg-gray-50 p-2 rounded-md truncate">{car.notes}</p>}
                                    </div>
                                    <div className="flex gap-2 self-center">
                                        <button onClick={() => handleOpenEditModal(car)} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-100 rounded-full"><PencilIcon className="w-5 h-5"/></button>
                                        <button onClick={() => handleDeleteCar(car.id)} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-100 rounded-full"><TrashIcon className="w-5 h-5"/></button>
                                    </div>
                                </div>
                            );
                        })
                    ) : (
                        <div className="text-center py-10 bg-white rounded-lg shadow-sm border">
                            <p className="text-gray-500">등록된 차량이 없습니다. (No hay coches)</p>
                        </div>
                    )}
                </div>
            </div>

            <CarFormModal isOpen={isModalOpen} onClose={handleCloseModal} onSave={handleSaveCar} carToEdit={carToEdit} houses={houses} />
        </div>
    );
};
