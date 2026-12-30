import { useEffect, useId, useRef, useState } from 'react';
import type { Html5Qrcode as Html5QrcodeInstance } from 'html5-qrcode';
import {
  AlertCircle,
  ArrowLeft,
  Barcode,
  Camera,
  Check,
  Loader2,
  Plus,
  Search,
} from 'lucide-react';
import type { PackagedFoodProduct } from '../types/kalo';
import { lookupOpenFoodFactsBarcode } from '../lib/openFoodFacts';
import { analyzeIngredientsFodmap } from '../lib/fodmapEngine';

export function BarcodeScannerView({
  cachedProducts,
  onProductFound,
  onSaveCustomProduct,
  onBack,
}: {
  cachedProducts: PackagedFoodProduct[];
  onProductFound: (product: PackagedFoodProduct) => void;
  onSaveCustomProduct: (product: PackagedFoodProduct) => void;
  onBack: () => void;
}) {
  const readerDomId = `kalo-barcode-${useId().replace(/:/g, '')}`;
  const scannerRef = useRef<Html5QrcodeInstance | null>(null);
  const handledRef = useRef(false);

  const [cameraState, setCameraState] = useState<
    'starting' | 'active' | 'denied' | 'stopped'
  >('starting');
  const [cameraNote, setCameraNote] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [notFoundCode, setNotFoundCode] = useState<string | null>(null);
  const [offlineCode, setOfflineCode] = useState<string | null>(null);

  // Custom product creation fields when barcode is unknown
  const [customName, setCustomName] = useState('');
  const [customBrand, setCustomBrand] = useState('');
  const [customKcal, setCustomKcal] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFat, setCustomFat] = useState('');
  const [customPortionG, setCustomPortionG] = useState('100');
  const [customIngredients, setCustomIngredients] = useState('');

  const stopCameraCleanly = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (!instance) return;
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
    } catch {
      // ignore stop race
    }
    try {
      instance.clear();
    } catch {
      // ignore clear race
    }
  };

  const handleBarcodeLookup = async (code: string) => {
    const digits = code.replace(/\D/g, '').trim();
    if (digits.length < 6) return;

    setLookingUp(true);
    setNotFoundCode(null);
    setOfflineCode(null);
    await stopCameraCleanly();
    setCameraState('stopped');

    const result = await lookupOpenFoodFactsBarcode(digits, cachedProducts);
    setLookingUp(false);

    if (result.status === 'found') {
      onProductFound(result.product);
    } else if (result.status === 'not_found') {
      setNotFoundCode(digits);
    } else {
      setOfflineCode(digits);
      setNotFoundCode(digits);
    }
  };

  useEffect(() => {
    let cancelled = false;
    handledRef.current = false;

    const startScanner = async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          if (!cancelled) {
            setCameraState('denied');
            setCameraNote(
              'Fotocamera non disponibile in questo browser (richiede HTTPS). Puoi inserire il codice a mano qui sotto.'
            );
          }
          return;
        }

        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import(
          'html5-qrcode'
        );
        if (cancelled) return;

        const scanner = new Html5Qrcode(readerDomId, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
          ],
          verbose: false,
        });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 240, height: 135 },
          },
          (decodedText) => {
            if (handledRef.current || cancelled) return;
            handledRef.current = true;
            void handleBarcodeLookup(decodedText);
          },
          () => {
            // frame without barcode
          }
        );

        if (cancelled) {
          await stopCameraCleanly();
          return;
        }
        setCameraState('active');
      } catch {
        if (!cancelled) {
          setCameraState('denied');
          setCameraNote(
            'Permesso fotocamera non concesso o camera assente. Inserisci il codice EAN manualmente qui sotto.'
          );
        }
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      void stopCameraCleanly();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readerDomId]);

  const handleSaveNewCustomProduct = () => {
    const kcal = Math.round(Number(customKcal.replace(',', '.')) || 0);
    if (!customName.trim() || kcal <= 0) return;

    const portionGrams = Math.max(
      5,
      Math.round(Number(customPortionG.replace(',', '.')) || 100)
    );
    const analysis = analyzeIngredientsFodmap(
      customIngredients,
      `${customName} ${customBrand}`
    );

    const product: PackagedFoodProduct = {
      id: `custom-${notFoundCode ?? Date.now()}`,
      barcode: notFoundCode ?? undefined,
      name: customName.trim(),
      brand: customBrand.trim() || undefined,
      kcalPer100g: kcal,
      proteinPer100g:
        Math.round((Number(customProtein.replace(',', '.')) || 0) * 10) / 10,
      carbsPer100g:
        Math.round((Number(customCarbs.replace(',', '.')) || 0) * 10) / 10,
      fatPer100g:
        Math.round((Number(customFat.replace(',', '.')) || 0) * 10) / 10,
      portionGrams,
      portionLabel: `1 porzione (${portionGrams}g)`,
      ingredientsText: customIngredients.trim() || undefined,
      fodmapPer100g: analysis.estimatedPer100g,
      detectedTriggers: Array.from(
        new Set(analysis.triggers.map((t) => t.label))
      ),
      source: 'custom',
    };

    onSaveCustomProduct(product);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            void stopCameraCleanly();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1.5 text-xs font-semibold text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Torna alla ricerca</span>
        </button>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
          <Barcode className="h-4 w-4 text-terracotta" />
          <span>EAN-13 / EAN-8 / UPC</span>
        </span>
      </div>

      {/* Camera viewfinder */}
      {!notFoundCode && (
        <div className="relative rounded-3xl overflow-hidden bg-ink/95 border border-line min-h-[200px] flex flex-col items-center justify-center">
          <div id={readerDomId} className="w-full max-h-[250px]" />

          {cameraState === 'starting' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/90 bg-black/50 p-4 text-center">
              <Camera className="h-6 w-6 animate-pulse" />
              <span className="text-xs font-medium">
                Avvio fotocamera posteriore...
              </span>
            </div>
          )}

          {cameraState === 'denied' && (
            <div className="p-5 text-center space-y-1.5">
              <AlertCircle className="h-6 w-6 text-amber mx-auto" />
              <p className="text-xs text-white/90 leading-relaxed">
                {cameraNote}
              </p>
            </div>
          )}

          {lookingUp && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 text-white p-4">
              <Loader2 className="h-6 w-6 animate-spin text-terracotta" />
              <span className="text-xs font-medium">
                Ricerca prodotto e analisi FODMAP su Open Food Facts...
              </span>
            </div>
          )}
        </div>
      )}

      {/* Manual EAN entry */}
      <div className="rounded-2xl bg-subtle/80 border border-line p-3.5 space-y-2">
        <label className="block text-xs font-semibold text-ink">
          Inserisci codice a barre a mano
        </label>
        <div className="flex gap-2">
          <input
            id="manual-barcode-input"
            type="text"
            inputMode="numeric"
            placeholder="Es. 8076809513753"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleBarcodeLookup(manualCode);
              }
            }}
            className="flex-1 rounded-2xl bg-card border border-line px-3.5 py-2 text-ink num focus:outline-none focus:border-terracotta"
          />
          <button
            id="manual-barcode-search-btn"
            type="button"
            disabled={lookingUp || manualCode.replace(/\D/g, '').length < 6}
            onClick={() => void handleBarcodeLookup(manualCode)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-terracotta disabled:opacity-45 text-white font-semibold px-4 py-2 text-sm"
          >
            <Search className="h-4 w-4" />
            <span>Cerca</span>
          </button>
        </div>
      </div>

      {/* Custom product registration if barcode is not on Open Food Facts */}
      {notFoundCode && (
        <div className="rounded-3xl bg-card border border-line p-4 space-y-3 animate-soft-in">
          <div className="flex items-start gap-2.5">
            <Plus className="h-5 w-5 text-terracotta shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-ink">
                {offlineCode
                  ? `Sei offline (codice ${notFoundCode})`
                  : `Codice ${notFoundCode} non trovato su Open Food Facts`}
              </h4>
              <p className="text-xs text-muted mt-0.5">
                Salvalo una volta nei tuoi cibi: sarà istantaneo ogni prossima
                volta che lo scansioni.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              placeholder="Nome prodotto *"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="col-span-2 rounded-2xl bg-subtle border border-line px-3.5 py-2 text-ink"
            />
            <input
              type="text"
              placeholder="Marca (opzionale)"
              value={customBrand}
              onChange={(e) => setCustomBrand(e.target.value)}
              className="rounded-2xl bg-subtle border border-line px-3.5 py-2 text-ink"
            />
            <input
              type="number"
              inputMode="numeric"
              placeholder="Porzione (g)"
              value={customPortionG}
              onChange={(e) => setCustomPortionG(e.target.value)}
              className="rounded-2xl bg-subtle border border-line px-3.5 py-2 text-ink num"
            />
          </div>

          <div className="grid grid-cols-4 gap-2">
            <label className="block">
              <span className="text-[11px] text-muted">Kcal/100g *</span>
              <input
                type="number"
                inputMode="numeric"
                value={customKcal}
                onChange={(e) => setCustomKcal(e.target.value)}
                className="mt-0.5 w-full rounded-xl bg-subtle border border-line px-2.5 py-2 text-ink num"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-muted">Prot (g)</span>
              <input
                type="text"
                inputMode="decimal"
                value={customProtein}
                onChange={(e) => setCustomProtein(e.target.value)}
                className="mt-0.5 w-full rounded-xl bg-subtle border border-line px-2.5 py-2 text-ink num"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-muted">Carb (g)</span>
              <input
                type="text"
                inputMode="decimal"
                value={customCarbs}
                onChange={(e) => setCustomCarbs(e.target.value)}
                className="mt-0.5 w-full rounded-xl bg-subtle border border-line px-2.5 py-2 text-ink num"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-muted">Grassi (g)</span>
              <input
                type="text"
                inputMode="decimal"
                value={customFat}
                onChange={(e) => setCustomFat(e.target.value)}
                className="mt-0.5 w-full rounded-xl bg-subtle border border-line px-2.5 py-2 text-ink num"
              />
            </label>
          </div>

          <textarea
            rows={2}
            placeholder="Incolla o scrivi ingredienti per analisi FODMAP automatica (opzionale)"
            value={customIngredients}
            onChange={(e) => setCustomIngredients(e.target.value)}
            className="w-full rounded-2xl bg-subtle border border-line px-3.5 py-2 text-ink"
          />

          <button
            type="button"
            disabled={!customName.trim() || !(Number(customKcal.replace(',', '.')) > 0)}
            onClick={handleSaveNewCustomProduct}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-terracotta disabled:opacity-45 text-white font-semibold py-3 px-4 text-sm"
          >
            <Check className="h-4 w-4" />
            <span>Salva nuovo prodotto nei miei cibi</span>
          </button>
        </div>
      )}
    </div>
  );
}
