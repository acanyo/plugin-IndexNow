<script lang="ts" setup>
import {
  Dialog,
  IconRefreshLine,
  Toast,
  VButton,
  VCard,
  VEmpty,
  VLoading,
  VPageHeader,
  VPagination,
  VSpace,
  VStatusDot,
} from "@halo-dev/components";
import type { StatusDotColor } from "@halo-dev/components";
import { axiosInstance } from "@halo-dev/api-client";
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { formatDatetime } from "@/utils/date";
import { indexNowApiClient } from "@/api";
import type { HandsomeIndexNowLogs } from "@/api/generated/models/handsome-index-now-logs";
import type { HandsomeIndexNowLogsList } from "@/api/generated/models/handsome-index-now-logs-list";
import IconUpload from "~icons/ri/upload-cloud-line";
import IconParkHelp from "~icons/icon-park-outline/help";

defineOptions({
  name: "LogsView",
});

const route = useRoute();
const router = useRouter();

function parsePositiveInt(value: unknown, fallback: number): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

const page = computed<number>({
  get: () => parsePositiveInt(route.query.page, 1),
  set: (value) => {
    router.replace({
      query: {
        ...route.query,
        page: String(value),
      },
    });
  },
});

const size = computed<number>({
  get: () => parsePositiveInt(route.query.size, 20),
  set: (value) => {
    router.replace({
      query: {
        ...route.query,
        size: String(value),
      },
    });
  },
});

const logs = ref<HandsomeIndexNowLogsList>();
const total = ref(0);
const isLoading = ref(true);
const isFetching = ref(false);
let requestSequence = 0;

async function refetch() {
  const seq = ++requestSequence;
  isFetching.value = true;
  if (!logs.value) {
    isLoading.value = true;
  }
  try {
    const { data } = await indexNowApiClient.logs.listHandsomeIndexNowLogs({
      page: page.value,
      size: size.value,
      sort: ["metadata.creationTimestamp,desc"],
    });
    if (seq !== requestSequence) return;
    logs.value = data;
    total.value = data.total ?? 0;
  } catch (e) {
    console.error("Failed to fetch IndexNow logs", e);
  } finally {
    if (seq === requestSequence) {
      isLoading.value = false;
      isFetching.value = false;
    }
  }
}

watch(
  [page, size],
  () => {
    refetch();
  },
  { immediate: true },
);

const formattedLogs = computed(() => {
  if (!logs.value?.items) return [];
  return logs.value.items.map((item: HandsomeIndexNowLogs) => ({
    ...item,
    metadata: {
      ...item.metadata,
      timestamp: formatDatetime(item.metadata.creationTimestamp || ""),
    },
  }));
});

function handleRefresh() {
  refetch();
}

const statusColor = (message: string): StatusDotColor => {
  if (message.includes("成功")) {
    return "success";
  }
  if (message.includes("失败")) {
    return "danger";
  }
  return "warning";
};

const statusText = (message: string) => {
  if (message.includes("成功")) {
    return "成功";
  }
  if (message.includes("失败")) {
    return "失败";
  }
  return "未知";
};

function handleClear() {
  Dialog.warning({
    title: "清空记录",
    description: "确定要清空所有推送记录吗？此操作不可恢复。",
    async onConfirm() {
      try {
        await axiosInstance.delete(
          "/apis/api.indexnow.lik.cc/v1alpha1/indexnow/clear",
        );
        Toast.success("清空成功");
      } catch (e) {
        console.error("Failed to clear IndexNow logs", e);
      }
      refetch();
    },
  });
}

function copyMessage(msg: string) {
  if (!msg) return;
  navigator.clipboard
    .writeText(msg)
    .then(() => {
      Toast.success("消息已复制");
    })
    .catch(() => {
      Toast.error("复制失败");
    });
}
</script>

<template>
  <VPageHeader title="indexNow推送日志">
    <template #icon>
      <IconUpload class="indexnow-header-icon" />
    </template>
    <template #actions>
      <VSpace>
        <VButton
          color="default"
          size="sm"
          :loading="isFetching"
          @click="handleRefresh"
        >
          <template #icon>
            <IconRefreshLine />
          </template>
          刷新
        </VButton>
        <VButton color="danger" @click="handleClear()"> 清空 </VButton>
      </VSpace>
    </template>
  </VPageHeader>
  <div v-permission="['plugin:indexnow:manage']" class="indexnow-page">
    <VCard flush>
      <div class="indexnow-body">
        <VLoading v-if="isLoading" />
        <Transition v-else-if="!logs?.items?.length" appear name="fade">
          <VEmpty
            message="当前还没有推送记录，请确保已经正确配置了搜索的信息"
            title="暂无推送记录"
          >
            <template #actions>
              <VSpace>
                <VButton :loading="isFetching" @click="refetch()">
                  刷新
                </VButton>
                <VButton
                  v-permission="['plugin:indexnow:manage']"
                  color="secondary"
                  @click="$router.push('/plugins/indexNow?tab=basic')"
                >
                  去配置
                </VButton>
              </VSpace>
            </template>
          </VEmpty>
        </Transition>
        <div v-else class="indexnow-table-wrap">
          <table class="indexnow-table">
            <thead>
              <tr>
                <th class="indexnow-th-url">
                  <div class="indexnow-th-label">URL</div>
                </th>
                <th class="indexnow-th-status">
                  <div class="indexnow-th-status-label">
                    状态/时间
                    <IconParkHelp
                      v-tooltip="'悬浮状态可查看返回信息，点击可复制返回信息'"
                      class="indexnow-help-icon"
                    />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="log in formattedLogs"
                :key="log.metadata.name"
                class="indexnow-row"
              >
                <td class="indexnow-td-url">
                  <a
                    :href="log.logsSpec?.pushUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="indexnow-url-link"
                  >
                    {{ log.logsSpec?.pushUrl || "无URL" }}
                  </a>
                </td>
                <td class="indexnow-td-status">
                  <div class="indexnow-status-time">
                    <span
                      v-tooltip="log.logsSpec?.message || ''"
                      class="indexnow-status-trigger"
                      @click="copyMessage(log.logsSpec?.message || '')"
                    >
                      <VStatusDot
                        :color="statusColor(log.logsSpec?.message || '')"
                        :text="statusText(log.logsSpec?.message || '')"
                        :animate="
                          statusColor(log.logsSpec?.message || '') === 'success'
                        "
                      />
                    </span>
                    <span class="indexnow-time">
                      {{ log.metadata.timestamp }}
                    </span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="indexnow-footer">
        <VPagination
          v-model:page="page"
          v-model:size="size"
          page-label="页"
          size-label="条 / 页"
          :total-label="`共 ${total} 项数据`"
          :total="total"
          :size-options="[10, 20, 30, 50, 100]"
        />
      </div>
    </VCard>
  </div>
</template>

<style scoped>
@layer halo-plugins.indexNow {
  .indexnow-header-icon {
    margin-right: 0.5rem;
    align-self: center;
  }

  .indexnow-page {
    padding: var(--ui-page-padding-block, 1rem)
      var(--ui-page-padding-inline, 1rem);
  }

  .indexnow-body {
    position: relative;
    width: 100%;
  }

  .indexnow-table-wrap {
    position: relative;
    width: 100%;
    overflow-x: auto;
  }

  .indexnow-table {
    width: 100%;
    border-collapse: collapse;
    color: var(--ui-color-foreground);
  }

  .indexnow-table thead tr {
    border-bottom: 1px solid var(--ui-color-border);
    background-color: var(--ui-color-surface-subtle);
  }

  .indexnow-th-url,
  .indexnow-th-status {
    padding: 0.75rem 1rem;
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--ui-color-foreground-secondary);
  }

  .indexnow-th-url {
    text-align: left;
  }

  .indexnow-th-status {
    text-align: right;
  }

  .indexnow-th-label {
    display: inline-flex;
    align-items: center;
    white-space: nowrap;
  }

  .indexnow-th-status-label {
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.25rem;
    white-space: nowrap;
  }

  .indexnow-help-icon {
    width: 1rem;
    height: 1rem;
    flex-shrink: 0;
    color: var(--ui-color-foreground-muted);
    cursor: help;
  }

  .indexnow-row {
    border-bottom: 1px solid var(--ui-color-border);
    transition: background-color 0.15s ease;
  }

  .indexnow-row:last-child {
    border-bottom: none;
  }

  .indexnow-row:hover {
    background-color: var(--ui-color-surface-subtle);
  }

  .indexnow-td-url,
  .indexnow-td-status {
    padding: 0.75rem 1rem;
    vertical-align: middle;
  }

  .indexnow-td-status {
    width: 14rem;
    text-align: right;
  }

  .indexnow-url-link {
    color: var(--ui-color-primary);
    text-decoration: none;
    word-break: break-all;
  }

  .indexnow-url-link:hover {
    text-decoration: underline;
  }

  .indexnow-status-time {
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
    min-width: 120px;
  }

  .indexnow-status-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 60px;
    max-width: 120px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
  }

  .indexnow-time {
    color: var(--ui-color-foreground-muted);
    font-size: 0.875rem;
    user-select: text;
    white-space: nowrap;
  }

  .indexnow-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 1rem;
    border-top: 1px solid var(--ui-color-border);
  }
}
</style>
