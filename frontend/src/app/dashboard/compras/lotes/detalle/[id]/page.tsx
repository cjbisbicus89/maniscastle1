'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowLeft, Loader2, Send, X, Trash2, Power, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { Batch } from '@/features/compras/types/purchase.types';
import { formatNumber } from '@/lib/utils';

import { Badge } from '@/components/ui/badge';

export default function DetalleLotePage() {
  const { t } = useTranslation(['purchases', 'common']);
  const params = useParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [batch, setBatch] = useState<Batch | null>(null);

  const getDocStatusBadge = (docstatus: number) => {
    switch (docstatus) {
      case 0: return <Badge variant="outline">{t('common:draft')}</Badge>;
      case 1: return <Badge variant="default" className="bg-green-600 hover:bg-green-700">{t('common:submitted')}</Badge>;
      case 2: return <Badge variant="destructive">{t('common:cancelled')}</Badge>;
      default: return null;
    }
  };

  const getDisabledBadge = (disabled: boolean) => {
    return disabled 
      ? <Badge variant="destructive" className="ml-2">{t('batch.inactive')}</Badge>
      : <Badge variant="default" className="bg-blue-600 hover:bg-blue-700 ml-2">{t('batch.active')}</Badge>;
  };

  useEffect(() => {
    loadBatch();
  }, [params.id]);

  const loadBatch = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await purchaseManagementService.getBatch(params.id as string);
      if (response.success) {
        setBatch(response.data);
      } else {
        setError(response.message || t('batch.error_load'));
      }
    } catch (err) {
      setError(t('batch.error_load'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    setActionLoading(true);
    setError(null);
    try {
      const response = await purchaseManagementService.submitBatch(params.id as string);
      if (response.success) {
        loadBatch();
      } else {
        setError(response.message || t('batch.error_submit'));
      }
    } catch (err) {
      setError(t('batch.error_submit'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    setActionLoading(true);
    setError(null);
    try {
      const response = await purchaseManagementService.cancelBatch(params.id as string);
      if (response.success) {
        loadBatch();
      } else {
        setError(response.message || t('batch.error_cancel'));
      }
    } catch (err) {
      setError(t('batch.error_cancel'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(t('batch.confirm_delete_draft_only'))) return;
    setActionLoading(true);
    setError(null);
    try {
      const response = await purchaseManagementService.deleteBatch(params.id as string);
      if (response.success) {
        router.push('/dashboard/compras/lotes/listado');
      } else {
        setError(response.message || t('batch.error_delete'));
      }
    } catch (err) {
      setError(t('batch.error_delete'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleActivate = async () => {
    setActionLoading(true);
    setError(null);
    try {
      const response = await purchaseManagementService.updateBatch(params.id as string, { disabled: false } as Partial<Batch>);
      if (response.success) {
        loadBatch();
      } else {
        setError(response.message || t('batch.error_activate'));
      }
    } catch (err) {
      setError(t('batch.error_activate'));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!batch) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertDescription>{t('batch.not_found')}</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <Button 
          variant="ghost" 
          onClick={() => router.push('/dashboard/compras/lotes/listado')}
          className="mb-4"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {t('common:back')}
        </Button>
        <div className="flex items-center gap-2 mb-2">
          <h1 className="text-2xl font-bold">{t('batch.detail_title')}</h1>
          {getDocStatusBadge(batch.docstatus)}
          {getDisabledBadge(batch.disabled || false)}
        </div>
        <p className="text-muted-foreground">{batch.name}</p>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>{t('batch.information')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">{t('batch.batch_id')}</p>
              <p className="font-medium">{batch.batch_id}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t('batch.item_code')}</p>
              <p className="font-medium">{batch.item}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t('batch.item_name')}</p>
              <p className="font-medium">{batch.item_name}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t('batch.batch_qty')}</p>
              <div className="flex items-center gap-2">
                <p className="font-bold text-lg text-primary">{formatNumber(batch.batch_qty)}</p>
                <span className="text-sm text-muted-foreground">{batch.stock_uom}</span>
                {batch.batch_qty > 0 && (
                  <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                    {t('batch.in_stock')}
                  </Badge>
                )}
              </div>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t('batch.manufacturing_date')}</p>
              <p className="font-medium">{batch.manufacturing_date || 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t('batch.expiry_date')}</p>
              <p className="font-medium">{batch.expiry_date || 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t('batch.supplier')}</p>
              <p className="font-medium">{batch.supplier || 'N/A'}</p>
            </div>
            {batch.reference_name && (
              <div>
                <p className="text-sm text-muted-foreground">{t('batch.reference')}</p>
                <div className="flex items-center gap-2">
                  <p className="font-medium">{batch.reference_name}</p>
                  <span className="text-xs text-muted-foreground">({batch.reference_doctype})</span>
                </div>
              </div>
            )}
          </div>
          {batch.description && (
            <div className="mt-4">
              <p className="text-sm text-muted-foreground">{t('batch.description')}</p>
              <p className="font-medium">{batch.description}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base font-medium">{t('batch.audit_info')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">{t('batch.creation')}</p>
              <p className="text-sm">{batch.creation ? new Date(batch.creation).toLocaleString() : 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t('batch.modified')}</p>
              <p className="text-sm">{batch.modified ? new Date(batch.modified).toLocaleString() : 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t('batch.owner')}</p>
              <p className="text-sm">{batch.owner || 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t('batch.modified_by')}</p>
              <p className="text-sm">{batch.modified_by || 'N/A'}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-2 justify-end flex-wrap">
        {batch.docstatus === 0 ? (
          <>
            <Button 
              variant="outline" 
              onClick={() => router.push(`/dashboard/compras/lotes/actualizar/${params.id}`)}
              disabled={actionLoading}
            >
              {t('common:edit')}
            </Button>
            <Button 
              variant="default" 
              onClick={handleSubmit}
              disabled={actionLoading}
            >
              {actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              <Send className="h-4 w-4 mr-2" />
              {t('common:submit')}
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleDelete}
              disabled={actionLoading}
            >
              {actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              <Trash2 className="h-4 w-4 mr-2" />
              {t('common:delete')}
            </Button>
          </>
        ) : batch.docstatus === 1 ? (
          <Button 
            variant="destructive" 
            onClick={handleCancel}
            disabled={actionLoading}
          >
            {actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            <X className="h-4 w-4 mr-2" />
            {t('common:cancel')}
          </Button>
        ) : null}
        {batch.disabled === true ? (
          <Button 
            variant="outline" 
            onClick={handleActivate}
            disabled={actionLoading}
          >
            {actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            <Power className="h-4 w-4 mr-2" />
            {t('batch.activate_batch')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
