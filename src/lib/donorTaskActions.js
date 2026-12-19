import { base44 } from '@/api/base44Client';

export async function completeDonorTask(task, { userName = '' } = {}) {
  if (task?.recommendation_id) {
    const res = await base44.functions.invoke('donorRecommendation', {
      action: 'complete',
      recommendation_id: task.recommendation_id,
    });
    return res.data;
  }
  return base44.entities.DonorTask.update(task.id, {
    status: 'completed',
    completed_at: new Date().toISOString(),
    completed_by_name: userName,
  });
}

export async function reopenDonorTask(task) {
  if (task?.recommendation_id) {
    await base44.entities.DonorRecommendation.update(task.recommendation_id, {
      status: 'accepted',
      completed_at: '',
      completed_by_name: '',
    }).catch(() => null);
  }
  return base44.entities.DonorTask.update(task.id, {
    status: 'open',
    completed_at: '',
    completed_by_name: '',
  });
}

export async function deleteDonorTask(task) {
  if (task?.recommendation_id) {
    await base44.entities.DonorRecommendation.update(task.recommendation_id, {
      status: 'open',
      linked_task_id: '',
      accepted_at: '',
      accepted_by_name: '',
      completed_at: '',
      completed_by_name: '',
      outcome_note: '',
    }).catch(() => null);
  }
  return base44.entities.DonorTask.delete(task.id);
}