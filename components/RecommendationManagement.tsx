
import React, { useState, useEffect, useRef } from 'react';
import type { RecommendationItem, RecommendationCategory, RecommendationCategoryConfig } from '../types';
import { Modal } from './Modal';
import { PencilIcon, TrashIcon, ArrowLeftIcon, CameraIcon, PhotoIcon, ArrowUpTrayIcon, LinkIcon, AdjustmentsHorizontalIcon, HomeModernIcon, FireIcon, BuildingStorefrontIcon } from './icons';
import { showToast } from '../services/toast';
import { REC_SITUATIONS, defaultSituationsFor } from './RecommendationsView';
import { RecSeedImport } from './RecSeedImport';

interface RecommendationManagementProps {
    recommendations: RecommendationItem[];
    categoryConfigs?: RecommendationCategoryConfig[];
    addRecommendation: (item: Omit<RecommendationItem, 'id' | 'imageUrl' | 'imagePath'>, imageFile?: File, imageUrlStr?: string) => Promise<void>;
    updateRecommendation: (id: string, data: Partial<Omit<RecommendationItem, 'id'>>, imageFile?: File) => Promise<void>;
    deleteRecommendation: (id: string) => Promise<void>;
    removeDuplicates: () => Promise<void>;
    updateCategoryConfig?: (id: RecommendationCategory, data: Partial<RecommendationCategoryConfig>, imageFile?: File) => Promise<void>;
    onBack: () => void;
    registerBackHandler?: (handler: () => boolean) => void;
    unregisterBackHandler?: () => void;
}

const categories: { id: RecommendationCategory; label: string; icon: any }[] = [
    { id: 'korean', label: '한인 편의시설 & 맛집', icon: HomeModernIcon },
    { id: 'food', label: '로컬 맛집 탐방', icon: FireIcon },
    { id: 'shopping', label: '쇼핑 및 여가', icon: BuildingStorefrontIcon },
    { id: 'tour', label: '관광 명소', icon: CameraIcon },
];

const positionOptions: { value: string; label: string }[] = [
    { value: 'object-center', label: '중앙 (Centro)' },
    { value: 'object-top', label: '위쪽 (Arriba)' },
    { value: 'object-bottom', label: '아래쪽 (Abajo)' },
    { value: 'object-left', label: '왼쪽 (Izquierda)' },
    { value: 'object-right', label: '오른쪽 (Derecha)' },
];

const RecommendationFormModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    onSave: (data: Omit<RecommendationItem, 'id' | 'imageUrl' | 'imagePath'>, imageFile?: File, imageUrlStr?: string) => Promise<void>;
    itemToEdit?: RecommendationItem | null;
}> = ({ isOpen, onClose, onSave, itemToEdit }) => {
    const [formData, setFormData] = useState<{
        category: RecommendationCategory;
        name: string;
        description: string;
        tags: string;
        mapUrl: string;
        imagePosition: string;
        imageUrlStr: string;
        driveMin: string;
        priceLevel: string;
        tip: string;
        phone: string;
        situations: string[];
        hours: string;
        address: string;
        website: string;
    }>({
        category: 'food',
        name: '',
        description: '',
        tags: '',
        mapUrl: '',
        imagePosition: 'object-center',
        imageUrlStr: '',
        driveMin: '', priceLevel: '', tip: '', phone: '', situations: [], hours: '', address: '', website: '',
    });
    
    const [imageSource, setImageSource] = useState<'file' | 'url'>('file');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isOpen) {
            if (itemToEdit) {
                setFormData({
                    category: itemToEdit.category,
                    name: itemToEdit.name,
                    description: itemToEdit.description,
                    tags: itemToEdit.tags.join(', '),
                    mapUrl: itemToEdit.mapUrl,
                    imagePosition: itemToEdit.imagePosition || 'object-center',
                    imageUrlStr: itemToEdit.imageUrl || '',
                    driveMin: itemToEdit.driveMin ? String(itemToEdit.driveMin) : '',
                    priceLevel: itemToEdit.priceLevel || '',
                    tip: itemToEdit.tip || '',
                    phone: itemToEdit.phone || '',
                    situations: itemToEdit.situations ?? defaultSituationsFor(itemToEdit.name),
                    hours: itemToEdit.hours || '',
                    address: itemToEdit.address || '',
                    website: itemToEdit.website || '',
                });
                setImagePreview(itemToEdit.imageUrl);
                setImageSource('url'); // Default to URL view for editing if exists
            } else {
                setFormData({
                    category: 'food',
                    name: '',
                    description: '',
                    tags: '',
                    mapUrl: '',
                    imagePosition: 'object-center',
                    imageUrlStr: '',
                    driveMin: '', priceLevel: '', tip: '', phone: '', situations: [], hours: '', address: '', website: '',
                });
                setImagePreview(null);
                setImageSource('file');
            }
            setImageFile(null);
        }
    }, [itemToEdit, isOpen]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setImageFile(file);
            const previewUrl = URL.createObjectURL(file);
            setImagePreview(previewUrl);
        }
    };

    const triggerFileInput = () => {
        if (fileInputRef.current) {
            fileInputRef.current.click();
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const tagsArray = formData.tags.split(',').map(t => t.trim()).filter(t => t !== '');
            
            await onSave({
                category: formData.category,
                name: formData.name,
                description: formData.description,
                tags: tagsArray,
                mapUrl: formData.mapUrl,
                imagePosition: formData.imagePosition as any,
                driveMin: Number(formData.driveMin) > 0 ? Math.round(Number(formData.driveMin)) : null,
                priceLevel: formData.priceLevel,
                tip: formData.tip.trim(),
                phone: formData.phone.trim(),
                situations: formData.situations,
                hours: formData.hours.trim(),
                address: formData.address.trim(),
                website: formData.website.trim(),
            }, 
            imageSource === 'file' && imageFile ? imageFile : undefined,
            imageSource === 'url' ? formData.imageUrlStr : undefined
            );
            
            onClose();
        } catch (error) {
            console.error("Error submitting form:", error);
            showToast("저장 중 오류가 발생했습니다.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={itemToEdit ? '추천 장소 수정 (Editar)' : '새 추천 장소 추가 (Agregar)'} size="lg">
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">카테고리 (Categoría)</label>
                    <select name="category" value={formData.category} onChange={handleChange} className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm">
                        {categories.map(c => (
                            <option key={c.id} value={c.id}>{c.label}</option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">이미지 (Imagen)</label>
                    
                    <div className="flex gap-4 mb-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input type="radio" name="imgSrc" checked={imageSource === 'file'} onChange={() => setImageSource('file')} className="text-primary-600 focus:ring-primary-500" />
                            <span className="text-sm">파일 업로드 (Subir)</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input type="radio" name="imgSrc" checked={imageSource === 'url'} onChange={() => setImageSource('url')} className="text-primary-600 focus:ring-primary-500" />
                            <span className="text-sm">URL 입력 (Enlace)</span>
                        </label>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-4">
                        <div className="w-full sm:w-1/3 aspect-video bg-gray-100 rounded-md border flex items-center justify-center overflow-hidden relative">
                            {imagePreview || (imageSource === 'url' && formData.imageUrlStr) ? (
                                <img 
                                    src={imageSource === 'file' ? imagePreview! : formData.imageUrlStr} 
                                    alt="Preview" 
                                    className={`w-full h-full object-cover ${formData.imagePosition}`} 
                                    onError={(e) => (e.currentTarget.src = 'https://via.placeholder.com/300?text=No+Image')}
                                />
                            ) : (
                                <PhotoIcon className="w-10 h-10 text-gray-300" />
                            )}
                        </div>
                        
                        <div className="flex-1 space-y-3">
                            {imageSource === 'file' ? (
                                <div>
                                    <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
                                    <button type="button" onClick={triggerFileInput} className="w-full flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white py-2 px-3 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50">
                                        <ArrowUpTrayIcon className="w-5 h-5"/> <span>이미지 선택 (Seleccionar)</span>
                                    </button>
                                    <p className="text-xs text-gray-500 mt-1">* 새 이미지를 선택하면 기존 이미지는 삭제됩니다.</p>
                                </div>
                            ) : (
                                <div>
                                    <input type="text" name="imageUrlStr" value={formData.imageUrlStr} onChange={handleChange} placeholder="https://example.com/image.jpg" className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" />
                                </div>
                            )}
                            
                            <div>
                                <label className="block text-xs font-medium text-gray-500 mb-1">이미지 정렬 (Alineación)</label>
                                <select name="imagePosition" value={formData.imagePosition} onChange={handleChange} className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm">
                                    {positionOptions.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">장소 이름 (Nombre)</label>
                    <input type="text" name="name" value={formData.name} onChange={handleChange} className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" required />
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">설명 (Descripción)</label>
                    <textarea name="description" rows={3} value={formData.description} onChange={handleChange} className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" required></textarea>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">태그 (Tags) - 쉼표(,)로 구분</label>
                    <input type="text" name="tags" value={formData.tags} onChange={handleChange} placeholder="예: 한식, 바베큐, 맛집" className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" />
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">구글맵 링크 (Enlace Mapa)</label>
                    <input type="text" name="mapUrl" value={formData.mapUrl} onChange={handleChange} className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" required />
                </div>


                <div className="rounded-xl bg-emerald-50/60 ring-1 ring-emerald-100 p-4 space-y-3">
                    <p className="text-sm font-bold text-emerald-900">손님 화면에 보이는 추가 정보 (선택)</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">늘봄에서 차로 (분)</label>
                            <input type="number" min={1} max={300} name="driveMin" value={formData.driveMin} onChange={handleChange} placeholder="예: 15" className="block w-full rounded-md border-gray-300 shadow-sm p-2 text-sm" />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">가격대</label>
                            <select name="priceLevel" value={formData.priceLevel} onChange={handleChange} className="block w-full rounded-md border-gray-300 shadow-sm p-2 text-sm">
                                <option value="">표시 안 함</option>
                                <option value="무료">무료</option>
                                <option value="$">$ (저렴)</option>
                                <option value="$$">$$ (보통)</option>
                                <option value="$$$">$$$ (조금 비쌈)</option>
                                <option value="$$$$">$$$$ (고급)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">전화번호</label>
                            <input type="tel" name="phone" value={formData.phone} onChange={handleChange} placeholder="+52 81 ..." className="block w-full rounded-md border-gray-300 shadow-sm p-2 text-sm" />
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">🕒 영업시간</label>
                            <input type="text" name="hours" value={formData.hours} onChange={handleChange} placeholder="예: 월~토 11:00–22:00" className="block w-full rounded-md border-gray-300 shadow-sm p-2 text-sm" />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">🔗 홈페이지·예약 링크</label>
                            <input type="url" name="website" value={formData.website} onChange={handleChange} placeholder="https://" className="block w-full rounded-md border-gray-300 shadow-sm p-2 text-sm" />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">📍 주소</label>
                        <input type="text" name="address" value={formData.address} onChange={handleChange} className="block w-full rounded-md border-gray-300 shadow-sm p-2 text-sm" />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">💬 사장님 한마디</label>
                        <input type="text" name="tip" maxLength={60} value={formData.tip} onChange={handleChange} placeholder="예: 짬뽕 국물이 한국 맛 그대로예요" className="block w-full rounded-md border-gray-300 shadow-sm p-2 text-sm" />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">상황별 추천 줄에 넣기</label>
                        <div className="flex flex-wrap gap-2">
                            {REC_SITUATIONS.map(st => {
                                const on = formData.situations.includes(st.key);
                                return (
                                    <button type="button" key={st.key}
                                        onClick={() => setFormData(prev => ({ ...prev, situations: on ? prev.situations.filter(k => k !== st.key) : [...prev.situations, st.key] }))}
                                        className={`px-2.5 py-1 rounded-full text-xs font-bold ring-1 ${on ? 'bg-emerald-600 text-white ring-emerald-600' : 'bg-white text-gray-600 ring-gray-200'}`}>{st.ko}</button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t mt-4">
                    <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 bg-white py-2 px-4 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50">취소 (Cancelar)</button>
                    <button type="submit" disabled={isSubmitting} className="rounded-lg border border-transparent bg-primary-600 py-2 px-4 text-sm font-medium text-white shadow-sm hover:bg-primary-700 disabled:bg-gray-400">
                        {isSubmitting ? '저장 중...' : '저장 (Guardar)'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

const CategoryConfigModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    config?: RecommendationCategoryConfig;
    category: { id: RecommendationCategory; label: string };
    onSave: (id: RecommendationCategory, data: Partial<RecommendationCategoryConfig>, imageFile?: File) => Promise<void>;
}> = ({ isOpen, onClose, config, category, onSave }) => {
    const [title, setTitle] = useState(config?.title || category.label);
    const [sub, setSub] = useState(config?.sub || '');
    const [imageSource, setImageSource] = useState<'file' | 'url'>('file');
    const [imageUrlStr, setImageUrlStr] = useState('');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(config?.imageUrl || null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isOpen) {
            setTitle(config?.title || category.label);
            setSub(config?.sub || '');
            setImagePreview(config?.imageUrl || null);
            setImageUrlStr(config?.imageUrl || '');
            
            // If existing URL is a firebase storage URL (simplified check), assume file mode initially, 
            // but for user convenience in editing, starting with 'url' mode if they want to replace it with external URL is fine.
            // However, sticking to 'file' as default is safer unless we detect it's an external URL.
            // Let's default to 'file' to encourage uploads, but if they want to change to URL, they can click radio.
            setImageSource('file');
            setImageFile(null);
        }
    }, [isOpen, config, category]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            // Prepare update data
            const updates: any = { title, sub };
            
            // If URL mode, set imageUrl explicitly
            if (imageSource === 'url') {
                updates.imageUrl = imageUrlStr;
            }

            // If file mode, imageFile will be passed (if selected)
            // If file mode but no file selected (and no change), updates doesn't have imageUrl, so it keeps old one.
            // The onSave logic handles cleanup.
            
            await onSave(category.id, updates, (imageSource === 'file' && imageFile) ? imageFile : undefined);
            onClose();
        } catch (error) {
            console.error(error);
            showToast("저장 실패");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`'${category.label}' 커버 설정`} size="md">
            <form onSubmit={handleSubmit} className="space-y-4">
                 <div className="w-full aspect-video bg-gray-100 rounded-md border flex items-center justify-center overflow-hidden relative mb-4">
                    {imagePreview || (imageSource === 'url' && imageUrlStr) ? (
                        <img 
                            src={imageSource === 'file' ? imagePreview! : imageUrlStr} 
                            alt="Cover Preview" 
                            className="w-full h-full object-cover" 
                            onError={(e) => (e.currentTarget.src = 'https://via.placeholder.com/300?text=No+Image')}
                        />
                    ) : (
                        <div className="text-gray-400 flex flex-col items-center">
                            <PhotoIcon className="w-10 h-10 mb-1" />
                            <span className="text-xs">이미지 없음</span>
                        </div>
                    )}
                </div>
                
                <div>
                     <label className="block text-sm font-medium text-gray-700 mb-1">이미지 소스 (Fuente de imagen)</label>
                     <div className="flex gap-4 mb-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input type="radio" name="coverImgSrc" checked={imageSource === 'file'} onChange={() => setImageSource('file')} className="text-primary-600 focus:ring-primary-500" />
                            <span className="text-sm">파일 업로드 (Subir)</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input type="radio" name="coverImgSrc" checked={imageSource === 'url'} onChange={() => setImageSource('url')} className="text-primary-600 focus:ring-primary-500" />
                            <span className="text-sm">URL 입력 (Enlace)</span>
                        </label>
                    </div>

                     {imageSource === 'file' ? (
                         <>
                            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
                            <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white py-2 px-3 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50">
                                <ArrowUpTrayIcon className="w-5 h-5"/> <span>이미지 파일 선택 (Seleccionar Archivo)</span>
                            </button>
                         </>
                     ) : (
                         <input 
                            type="text" 
                            value={imageUrlStr} 
                            onChange={(e) => setImageUrlStr(e.target.value)} 
                            placeholder="https://example.com/image.jpg"
                            className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" 
                         />
                     )}
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">메뉴 제목 (Título)</label>
                    <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" />
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">부제목 (Subtítulo)</label>
                    <input type="text" value={sub} onChange={(e) => setSub(e.target.value)} className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" />
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t mt-4">
                    <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 bg-white py-2 px-4 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50">취소</button>
                    <button type="submit" disabled={isSubmitting} className="rounded-lg border border-transparent bg-primary-600 py-2 px-4 text-sm font-medium text-white shadow-sm hover:bg-primary-700 disabled:bg-gray-400">
                        {isSubmitting ? '저장 중...' : '저장 (Guardar)'}
                    </button>
                </div>
            </form>
        </Modal>
    );
};

export const RecommendationManagement: React.FC<RecommendationManagementProps> = ({ 
    recommendations, 
    addRecommendation, 
    updateRecommendation, 
    deleteRecommendation, 
    removeDuplicates,
    updateCategoryConfig,
    categoryConfigs,
    onBack,
    registerBackHandler,
    unregisterBackHandler
}) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [itemToEdit, setItemToEdit] = useState<RecommendationItem | null>(null);
    const [filterCategory, setFilterCategory] = useState<RecommendationCategory | 'all'>('all');
    
    // Category Config State
    const [isCategoryMode, setIsCategoryMode] = useState(false);
    const [seedOpen, setSeedOpen] = useState(false);
    const [configModalOpen, setConfigModalOpen] = useState(false);
    const [categoryToConfig, setCategoryToConfig] = useState<{ id: RecommendationCategory; label: string } | null>(null);

    useEffect(() => {
        if ((isModalOpen || configModalOpen || isCategoryMode) && registerBackHandler) {
            registerBackHandler(() => {
                if (configModalOpen) {
                    setConfigModalOpen(false);
                    return true;
                }
                if (isModalOpen) {
                    handleCloseModal();
                    return true;
                }
                if (isCategoryMode) {
                    setIsCategoryMode(false);
                    return true;
                }
                return false;
            });
        } else if (unregisterBackHandler) {
            unregisterBackHandler();
        }
    }, [isModalOpen, configModalOpen, isCategoryMode, registerBackHandler, unregisterBackHandler]);

    const handleAddNew = () => {
        setItemToEdit(null);
        setIsModalOpen(true);
    };

    const handleEdit = (item: RecommendationItem) => {
        setItemToEdit(item);
        setIsModalOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('정말로 삭제하시겠습니까? (¿Eliminar?)')) {
            await deleteRecommendation(id);
        }
    };
    
    const handleRemoveDuplicates = async () => {
        if (window.confirm('중복된 추천 장소 정보를 모두 삭제하시겠습니까?\n이름이 같은 항목 중 하나만 남기고 나머지는 삭제됩니다.\n(¿Eliminar recomendaciones duplicadas?)')) {
            await removeDuplicates();
        }
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setItemToEdit(null);
    };

    const handleSave = async (data: Omit<RecommendationItem, 'id' | 'imageUrl' | 'imagePath'>, imageFile?: File, imageUrlStr?: string) => {
        if (itemToEdit) {
            const updates: any = { ...data };
            // Only update imageUrl if explicitly provided (file or new url string)
            if (imageUrlStr && !imageFile) {
                updates.imageUrl = imageUrlStr;
            }
            await updateRecommendation(itemToEdit.id, updates, imageFile);
        } else {
            await addRecommendation(data, imageFile, imageUrlStr);
        }
    };

    const filteredItems = filterCategory === 'all' 
        ? recommendations 
        : recommendations.filter(r => r.category === filterCategory);

    const handleOpenCategoryConfig = (cat: { id: RecommendationCategory; label: string }) => {
        setCategoryToConfig(cat);
        setConfigModalOpen(true);
    };
    
    const handleSaveCategoryConfig = async (id: RecommendationCategory, data: any, file?: File) => {
        if (updateCategoryConfig) {
            await updateCategoryConfig(id, data, file);
        }
    };

    if (isCategoryMode) {
        return (
            <div className="h-full flex flex-col bg-gray-50">
                <header className="flex items-center gap-4 px-4 sm:px-6 py-4 border-b bg-white flex-shrink-0">
                    <button onClick={() => setIsCategoryMode(false)} className="p-2 hover:bg-gray-100 rounded-full text-gray-500 hover:text-gray-800">
                        <ArrowLeftIcon className="w-6 h-6" />
                    </button>
                    <h2 className="text-2xl font-bold text-gray-800">메뉴 커버 설정 (Configuración de Menú)</h2>
                </header>
                <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        {categories.map(cat => {
                            const config = categoryConfigs?.find(c => c.id === cat.id);
                            return (
                                <div key={cat.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden group">
                                    <div className="aspect-video bg-gray-100 relative">
                                         {config?.imageUrl ? (
                                            <img src={config.imageUrl} alt={cat.label} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-gray-400">
                                                <PhotoIcon className="w-12 h-12" />
                                            </div>
                                        )}
                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                            <button 
                                                onClick={() => handleOpenCategoryConfig(cat)}
                                                className="bg-white text-gray-800 px-4 py-2 rounded-lg font-bold shadow-lg hover:bg-gray-100 flex items-center gap-2"
                                            >
                                                <PencilIcon className="w-5 h-5" /> 수정
                                            </button>
                                        </div>
                                    </div>
                                    <div className="p-4">
                                        <h3 className="font-bold text-lg text-gray-900">{config?.title || cat.label}</h3>
                                        <p className="text-gray-500 text-sm">{config?.sub || '(부제목 없음)'}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
                {categoryToConfig && (
                    <CategoryConfigModal 
                        isOpen={configModalOpen}
                        onClose={() => setConfigModalOpen(false)}
                        category={categoryToConfig}
                        config={categoryConfigs?.find(c => c.id === categoryToConfig.id)}
                        onSave={handleSaveCategoryConfig}
                    />
                )}
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col bg-gray-50">
            <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-4 sm:px-6 py-4 border-b bg-white flex-shrink-0">
                <div className="flex items-center gap-3">
                    <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full text-gray-500 hover:text-gray-800">
                        <ArrowLeftIcon className="w-6 h-6" />
                    </button>
                    <h2 className="text-2xl font-bold text-gray-800">추천 장소 관리 (Recomendaciones)</h2>
                </div>
                <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                    <button
                         onClick={() => setIsCategoryMode(true)}
                         className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 shadow-sm text-sm font-medium transition-colors"
                     >
                         <AdjustmentsHorizontalIcon className="w-4 h-4"/> 메뉴 설정
                     </button>
                    <button
                        onClick={() => setSeedOpen(true)}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-3 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 shadow-sm text-sm font-medium transition-colors"
                    >
                        📥 새 추천 장소 받기
                    </button>
                    <button
                        onClick={handleRemoveDuplicates}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-3 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 shadow-sm text-sm font-medium transition-colors"
                    >
                        중복 제거
                    </button>
                    <button
                        onClick={handleAddNew}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 shadow-sm text-sm font-medium transition-colors"
                    >
                        + 추가 (Agregar)
                    </button>
                </div>
            </header>

            {seedOpen && (
                <RecSeedImport isOpen={seedOpen} onClose={() => setSeedOpen(false)} recommendations={recommendations}
                    addRecommendation={addRecommendation} updateRecommendation={updateRecommendation} />
            )}
            <div className="p-4 border-b bg-white flex gap-2 overflow-x-auto whitespace-nowrap flex-shrink-0">
                <button onClick={() => setFilterCategory('all')} className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors border ${filterCategory === 'all' ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'}`}>전체 (Todos)</button>
                {categories.map(c => (
                    <button key={c.id} onClick={() => setFilterCategory(c.id)} className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors border ${filterCategory === c.id ? 'bg-primary-100 text-primary-800 border-primary-200' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'}`}>
                        {c.label}
                    </button>
                ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredItems.map(item => (
                        <div 
                            key={item.id} 
                            onClick={() => window.open(item.mapUrl, '_blank')}
                            className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col hover:shadow-md transition-shadow cursor-pointer group"
                        >
                            <div className="h-40 bg-gray-100 relative">
                                <img 
                                    src={item.imageUrl} 
                                    alt={item.name} 
                                    className={`w-full h-full object-cover ${item.imagePosition || 'object-center'}`} 
                                    onError={(e) => (e.currentTarget.src = 'https://via.placeholder.com/300?text=No+Image')}
                                />
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 z-10">
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); handleEdit(item); }} 
                                        className="p-2 bg-white/20 text-white rounded-full hover:bg-white/40"
                                    >
                                        <PencilIcon className="w-6 h-6" />
                                    </button>
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); handleDelete(item.id); }} 
                                        className="p-2 bg-white/20 text-white rounded-full hover:bg-red-500"
                                    >
                                        <TrashIcon className="w-6 h-6" />
                                    </button>
                                </div>
                                <span className="absolute top-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded backdrop-blur-sm">
                                    {categories.find(c => c.id === item.category)?.label.split(' ')[0]}
                                </span>
                            </div>
                            <div className="p-4 flex-1 flex flex-col">
                                <h3 className="font-bold text-lg text-gray-800 mb-1">{item.name}</h3>
                                <p className="text-sm text-gray-600 line-clamp-2 mb-3 flex-1">{item.description}</p>
                                <div className="flex flex-wrap gap-1 mb-3">
                                    {item.tags.map((tag, i) => (
                                        <span key={i} className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded border border-gray-200">#{tag}</span>
                                    ))}
                                </div>
                                <div className="text-xs text-blue-600 flex items-center gap-1 hover:underline mt-auto">
                                    <LinkIcon className="w-3 h-3" /> 지도 보기
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
                {filteredItems.length === 0 && (
                    <div className="text-center py-10 text-gray-500">
                        등록된 장소가 없습니다. (No hay recomendaciones)
                    </div>
                )}
            </div>

            <RecommendationFormModal 
                isOpen={isModalOpen} 
                onClose={handleCloseModal} 
                onSave={handleSave} 
                itemToEdit={itemToEdit} 
            />
        </div>
    );
}
