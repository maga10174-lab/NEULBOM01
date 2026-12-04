
import React, { useState, useRef } from 'react';
import type { Booking as BookingType } from '../types';
import { validateFlightTicket } from '../hooks/useGuestHouseData';
import { CheckCircleIcon, ArrowUpTrayIcon, CameraIcon } from './icons';
import { showToast } from '../services/toast';
import { useLang } from '../services/lang';
import { MyBookingStatus } from './MyBookingStatus';

interface BookingProps {
  addBooking: (booking: Omit<BookingType, 'id' | 'status' | 'flightTicketUrl'>, flightTicket?: File) => Promise<string>;
  onBack: () => void;
}

const getTodayString = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const Booking: React.FC<BookingProps> = ({ addBooking, onBack }) => {
  const [formData, setFormData] = useState({
    guestName: '',
    phoneNumber: '',
    arrivalDate: getTodayString(),
    departureDate: getTodayString(),
    kakaoId: '',
    flightNumber: '',
    numberOfGuests: 1,
  });
  const [flightTicket, setFlightTicket] = useState<File | undefined>();
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [bookingId, setBookingId] = useState('');
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const { bi, t } = useLang();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({
        ...prev,
        [name]: type === 'number' ? parseInt(value, 10) || 1 : value
    }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      // Storage 규칙과 같은 조건(이미지/PDF, 10MB 미만)을 업로드 전에 미리 확인
      const validationError = validateFlightTicket(file);
      if (validationError) {
        showToast(validationError);
        e.target.value = '';
        return;
      }
      setFlightTicket(file);
    }
  };

  const triggerFileInput = (mode: 'file' | 'camera') => {
    if (fileInputRef.current) {
        if (mode === 'camera') {
            fileInputRef.current.removeAttribute('multiple');
            fileInputRef.current.setAttribute('capture', 'environment');
        } else {
            fileInputRef.current.removeAttribute('capture');
        }
        fileInputRef.current.click();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const bookingData = {
          ...formData,
          flightTicketName: flightTicket?.name || undefined
      };

      const id = await addBooking(bookingData, flightTicket);
      setBookingId(id || '');
      setIsSubmitted(true);

    } catch (error) {
      console.error("Failed to add booking:", error);
      showToast("예약 신청 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.\n(Error al enviar la reserva. Inténtelo de nuevo.)");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-md max-w-lg mx-auto text-center animate-fade-in-up">
        <CheckCircleIcon className="w-16 h-16 text-primary-500 mx-auto" />
        <h2 className="text-2xl font-bold text-gray-800 mt-4">{t('예약 신청 완료', 'Solicitud enviada')}</h2>
        <p className="text-gray-600 mt-2 text-sm">{t('예약 정보가 전송되었습니다. 담당자가 확인 후 카카오톡으로 연락드립니다.', 'Recibimos su solicitud. Le contactaremos por KakaoTalk.')}</p>
        {bookingId && (
          <div className="mt-5 bg-gray-50 border border-gray-200 rounded-xl p-4">
            <p className="text-xs font-bold text-gray-500">{t('예약 번호 (확인할 때 필요해요)', 'Número de reserva (guárdelo)')}</p>
            <p className="font-mono text-sm sm:text-base font-bold text-gray-900 mt-1 break-all select-all">{bookingId}</p>
            <button
              type="button"
              onClick={() => { navigator.clipboard?.writeText(bookingId).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {}); }}
              className="mt-2 text-xs font-bold text-primary-700 hover:underline"
            >{copied ? t('복사됨 ✓', 'Copiado ✓') : t('번호 복사', 'Copiar')}</button>
            <p className="text-[11px] text-gray-400 mt-1">{t('이 기기에서는 메인 화면 "내 예약 확인"에서 언제든 볼 수 있습니다.', 'En este dispositivo puede verla en "Mi reserva".')}</p>
          </div>
        )}
        <div className="mt-5 flex flex-col sm:flex-row gap-2 justify-center">
          <button onClick={() => setIsStatusOpen(true)} className="h-11 px-5 rounded-full bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm">{t('예약 상태 보기', 'Ver estado')}</button>
          <button onClick={onBack} className="h-11 px-5 rounded-full border border-gray-300 text-gray-700 font-bold text-sm hover:bg-gray-50">{t('처음 화면으로', 'Volver al inicio')}</button>
        </div>
        <MyBookingStatus isOpen={isStatusOpen} onClose={() => setIsStatusOpen(false)} />
      </div>
    )
  }

  return (
    <div className="w-full">
      <div className="bg-white p-6 rounded-lg shadow-md">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">{bi('예약 신청 (Reserva)')}</h2>
          <button
            onClick={onBack}
            className="bg-white hover:bg-gray-100 text-gray-800 font-semibold py-2 px-4 border border-gray-300 rounded-lg shadow-sm transition-colors text-sm"
          >
            &larr; {bi('나가기 (Salir)')}
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="bg-blue-50 p-3 rounded-md mb-4 text-sm text-blue-800">
             * {t('이름, 항공편명, 카카오톡 ID는 필수 입력 항목입니다.', 'Nombre, Nº Vuelo e ID Kakao son obligatorios.')}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="guestName" className="block text-sm font-medium text-gray-700 mb-1">{bi('예약자 성함 (Nombre)')} <span className="text-red-500">*</span></label>
              <input type="text" name="guestName" id="guestName" value={formData.guestName} onChange={handleInputChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" required />
            </div>
             <div>
              <label htmlFor="numberOfGuests" className="block text-sm font-medium text-gray-700 mb-1">{bi('총 인원 (Personas)')}</label>
              <input type="number" name="numberOfGuests" id="numberOfGuests" value={formData.numberOfGuests} onChange={handleInputChange} min="1" className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" />
            </div>
          </div>

          <div>
            <label htmlFor="phoneNumber" className="block text-sm font-medium text-gray-700 mb-1">{bi('전화번호 (Teléfono)')}</label>
            <input type="tel" name="phoneNumber" id="phoneNumber" value={formData.phoneNumber} onChange={handleInputChange} placeholder={bi('선택사항 (Opcional)')} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="arrivalDate" className="block text-sm font-medium text-gray-700 mb-1">{bi('입국일 (Llegada)')}</label>
              <input type="date" name="arrivalDate" id="arrivalDate" value={formData.arrivalDate} onChange={handleInputChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" />
            </div>
            <div>
              <label htmlFor="departureDate" className="block text-sm font-medium text-gray-700 mb-1">{bi('출국일 (Salida)')}</label>
              <input type="date" name="departureDate" id="departureDate" value={formData.departureDate} onChange={handleInputChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" />
            </div>
          </div>
          <div>
            <label htmlFor="flightNumber" className="block text-sm font-medium text-gray-700 mb-1">{bi('항공편명 (Nº Vuelo)')} <span className="text-red-500">*</span></label>
            <input type="text" name="flightNumber" id="flightNumber" value={formData.flightNumber} onChange={handleInputChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" required />
          </div>
           <div>
            <label htmlFor="kakaoId" className="block text-sm font-medium text-gray-700 mb-1">{bi('카카오톡 ID (ID Kakao)')} <span className="text-red-500">*</span></label>
            <input type="text" name="kakaoId" id="kakaoId" value={formData.kakaoId} onChange={handleInputChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2 text-sm" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{bi('항공권 사진/파일 (Boleto de avión)')}</label>
            <input
              type="file"
              name="flightTicket"
              id="flightTicket"
              ref={fileInputRef}
              onChange={handleFileChange}
              className="hidden"
              accept="image/*,application/pdf"
            />
             <div className="mt-1 grid grid-cols-2 gap-3">
                <button type="button" onClick={() => triggerFileInput('file')} className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white py-2 px-3 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 transition-colors">
                    <ArrowUpTrayIcon className="w-5 h-5"/> <span>{bi('파일 업로드 (Archivo)')}</span>
                </button>
                <button type="button" onClick={() => triggerFileInput('camera')} className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white py-2 px-3 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 transition-colors">
                    <CameraIcon className="w-5 h-5"/> <span>{bi('촬영 (Cámara)')}</span>
                </button>
            </div>
             {flightTicket && (
                <div className="mt-2 text-xs text-gray-600 bg-gray-100 p-2 rounded-md flex justify-between items-center">
                    <div>
                        <p className="font-medium">{bi('선택됨 (Seleccionado)')}:</p>
                        <p className="truncate max-w-[200px]">{flightTicket.name}</p>
                    </div>
                    <button type="button" onClick={() => setFlightTicket(undefined)} className="text-red-500 hover:text-red-700 text-xs font-bold">삭제</button>
                </div>
            )}
          </div>
          <button type="submit" disabled={isSubmitting} className="w-full bg-primary-600 text-white py-3 px-4 rounded-lg hover:bg-primary-700 font-bold text-base transition-colors disabled:bg-gray-400 shadow-md">
            {isSubmitting ? bi('전송 중... (Enviando...)') : bi('예약 신청하기 (Enviar Solicitud)')}
          </button>
        </form>
      </div>
    </div>
  );
};
