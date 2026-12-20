import { definePlugin } from "@halo-dev/ui-shared";
import LogsView from "@/views/LogsView.vue";
import { Dialog, IconUpload, Toast, VDropdownItem } from "@halo-dev/components";
import { markRaw } from "vue";
import { axiosInstance } from "@halo-dev/api-client";
import type { ListedPost } from "@halo-dev/api-client";
import { AxiosError } from "axios";

export default definePlugin({
  components: {},
  routes: [
    {
      parentName: "ToolsRoot",
      route: {
        path: "/indexnow",
        name: "IndexNow",
        component: LogsView,
        meta: {
          title: "IndexNow推送日志",
          description: "管理你的IndexNow推送日志",
          searchable: true,
          permissions: ["plugin:indexnow:view"],
          menu: {
            name: "IndexNow推送日志",
            icon: markRaw(IconUpload),
            priority: 0,
          },
        },
      },
    },
  ],
  extensionPoints: {
    "post:list-item:operation:create": () => {
      return [
        {
          priority: 21,
          component: markRaw(VDropdownItem),
          label: "同步IndexNow索引",
          visible: true,
          action: async (item?: ListedPost) => {
            if (!item) return;
            Dialog.warning({
              title: "同步IndexNow索引",
              description: "确定同步此文章吗?",
              onConfirm: async () => {
                try {
                  await axiosInstance.post(
                    `/apis/api.indexnow.lik.cc/v1alpha1/indexnow/push`,
                    item.post,
                    {
                      headers: {
                        "Content-Type": "application/json",
                      },
                    },
                  );
                  Toast.success("同步IndexNow索引成功！");
                } catch (error) {
                  if (error instanceof AxiosError) {
                    const data = error.response?.data;
                    const msg =
                      typeof data === "string" ? data : "同步失败，请重试";
                    Toast.error(msg);
                  } else {
                    Toast.error("同步失败，请重试");
                  }
                }
              },
            });
          },
        },
      ];
    },
  },
});
