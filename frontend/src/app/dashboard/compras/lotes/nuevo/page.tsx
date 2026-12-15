'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form';
import { ArrowLeft, Loader2, Link as IconLink } from 'lucide-react';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { BatchFormData } from '@/features/compras/types/purchase.types';
import RelatedSelect from '@/features/compras/components/RelatedSelect';

export default function NuevoLotePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation(['purchases', 'common']);
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fromQI = searchParams.get('from_qi');

  const [formData, setFormData] = useState<BatchFormData>({
    batch_id: '',
    item: '',
    batch_qty: 0,
    expiry_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    stock_uom: 'Nos'
  });

  const [sourceInfo, setSourceInfo] = useState<{
    id: string;
    type: string;
    reference_name?: string;
  } | null>(null);

  useEffect(() => {
    if (fromQI) {
      prepareFromQI(fromQI);
    }
  }, [fromQI]);

  const prepareFromQI = async (qiId: string) => {
    setPreparing(true);
    try {
      const response = await purchaseManagementService.prepareBatchFromQualityInspection(qiId);
      if (response.success) {
        const data = response.data;
        setFormData({
          batch_id: data._suggested_batch_id || '',
          item: data.item,
          batch_qty: data.sample_size || 0,
          manufacturing_date: data.manufacturing_date,
          expiry_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          stock_uom: 'Nos' // O extraer del PR si estuviera disponible
        });
        setSourceInfo({
          id: data._source_id,
          type: data._source_type,
          reference_name: data.reference_name
        });
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || t('batch.error_load_preparation'));
    } finally {
      setPreparing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await purchaseManagementService.createBatch(formData);
      if (response.success) {
        // Si venimos de un PR, intentar actualizar el PR con el nuevo lote
        if (sourceInfo?.reference_name && sourceInfo.type === 'Quality Inspection') {
          try {
            // Auto-asignar el lote al PR
            await purchaseManagementService.assignBatchToReceipt(
              sourceInfo.reference_name,
              formData.item,
              formData.batch_id
            );
            // Redirigir al PR
            router.push(`/dashboard/compras/recepciones/detalle/${sourceInfo.reference_name}`);
          } catch (assignError) {
            console.error('Error auto-assigning batch:', assignError);
            // Si falla la auto-asignación, al menos redirigir al PR para que el usuario lo intente
            router.push(`/dashboard/compras/recepciones/detalle/${sourceInfo.reference_name}`);
          }
        } else {
          router.push(`/dashboard/compras/lotes/detalle/${response.data.name}`);
        }
      } else {
        setError(response.message || t('batch.error_create'));
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || t('batch.error_create'));
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: keyof BatchFormData, value: string | number | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="w-full space-y-5 p-6">
      <div className="flex items-center justify-between rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/compras/lotes/listado">
            <Button variant="outline" size="sm" className="h-9 gap-1.5">
              <ArrowLeft className="h-4 w-4" /> {t('common:back')}
            </Button>
          </Link>
          <div>
            <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
              {t('batch.new_title')}
            </h1>
            <p className="text-xs text-muted-foreground">{t('batch.new_description')}</p>
          </div>
        </div>
      </div>

      <Card className="rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
        <CardHeader>
          <CardTitle>{t('batch.new_title')}</CardTitle>
          <CardDescription>
            {t('batch.new_description')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <Label htmlFor="batch_id" className="text-xs font-bold uppercase text-muted-foreground mb-2 block">
                  {t('batch.batch_id')}
                </Label>
                <Input
                  id="batch_id"
                  value={formData.batch_id}
                  onChange={(e) => handleInputChange('batch_id', e.target.value)}
                  placeholder="Lote-001"
                  className="font-medium"
                  required
                />
              </div>
              <div>
                <RelatedSelect
                  label={t('batch.item_code')}
                  value={formData.item}
                  onChange={(value) => handleInputChange('item', value)}
                  entityType="item"
                  placeholder={t('batch.select_item')}
                  required
                />
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <Label htmlFor="batch_qty" className="text-xs font-bold uppercase text-muted-foreground mb-2 block">
                  {t('batch.batch_qty')}
                </Label>
                <NumberInput
                  id="batch_qty"
                  value={formData.batch_qty || 0}
                  onChange={(value) => handleInputChange('batch_qty', value)}
                  decimals={0}
                  required
                />
              </div>
              <div>
                <Label htmlFor="manufacturing_date" className="text-xs font-bold uppercase text-muted-foreground mb-2 block">
                  {t('batch.manufacturing_date')}
                </Label>
                <Input
                  id="manufacturing_date"
                  type="date"
                  value={formData.manufacturing_date || ''}
                  onChange={(e) => handleInputChange('manufacturing_date', e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="expiry_date" className="text-xs font-bold uppercase text-muted-foreground mb-2 block">
                  {t('batch.expiry_date')}
                </Label>
                <Input
                  id="expiry_date"
                  type="date"
                  value={formData.expiry_date || ''}
                  onChange={(e) => handleInputChange('expiry_date', e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="stock_uom" className="text-xs font-bold uppercase text-muted-foreground mb-2 block">
                  {t('batch.stock_uom')}
                </Label>
                <Input
                  id="stock_uom"
                  value={formData.stock_uom || ''}
                  onChange={(e) => handleInputChange('stock_uom', e.target.value)}
                  required
                />
              </div>
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="flex gap-2 justify-end pt-4 border-t">
              <Button 
                type="button" 
                variant="ghost" 
                onClick={() => router.push('/dashboard/compras/lotes/listado')}
              >
                {t('common:cancel')}
              </Button>
              <Button type="submit" disabled={loading} className="px-8">
                {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {t('batch.create')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

