const pageData = {
  "pageId": "123",
  "pageName": "测试",
  "preview_img": "",
  "config": {
    "props": {
      "theme": "#0051fc"
    },
    "style": {
      "color": "#000",
      "backgroundColor": "#fff",
      "padding": "0px 20px 20px 20px"
    },
    "scopeCss": "",
    "scopeStyle": {
      "color": "#000",
      "backgroundColor": "#fff",
      "padding": "0px 20px 20px 20px"
    },
    "events": [],
    "api": {
      "sourceType": "json",
      "id": "",
      "source": {},
      "sourceField": ""
    }
  },
  "events": [],
  "apis": {},
  "elements": [
    {
      "id": "Tabs_49lp968s21",
      "type": "Tabs",
      "name": "Tabs容器",
      "elements": [
        {
          "id": "Tab_er59ysmfj4",
          "parentId": "Tabs_49lp968s21",
          "type": "Tab",
          "name": "子标签",
          "elements": [
            {
              "id": "Div_8dooz702h5",
              "type": "Div",
              "name": "Div容器",
              "elements": [
                {
                  "id": "PieChart_a7cc74j5ew",
                  "parentId": "Div_8dooz702h5",
                  "type": "PieChart",
                  "name": "饼图",
                  "elements": []
                },
                {
                  "id": "ColumnChart_cu3uoiwjk6",
                  "parentId": "Div_8dooz702h5",
                  "type": "ColumnChart",
                  "name": "柱状图",
                  "elements": []
                },
                {
                  "id": "LineChart_eex9kkehvr",
                  "parentId": "Div_8dooz702h5",
                  "type": "LineChart",
                  "name": "折线图",
                  "elements": []
                },
                {
                  "id": "TinyLine_59vt24cwcx",
                  "parentId": "Div_8dooz702h5",
                  "type": "TinyLine",
                  "name": "迷你折线图",
                  "elements": []
                }
              ],
              "parentId": "Tab_er59ysmfj4"
            }
          ]
        },
        {
          "id": "Tab_dqg2ekku31",
          "parentId": "Tabs_49lp968s21",
          "type": "Tab",
          "name": "子标签",
          "elements": [
            {
              "id": "SearchForm_24anob0x87",
              "parentId": "Tab_dqg2ekku31",
              "type": "SearchForm",
              "name": "搜索表单",
              "elements": [
                {
                  "id": "Input_5dm3v02pr9",
                  "parentId": "SearchForm_24anob0x87",
                  "type": "Input",
                  "name": "文本框",
                  "elements": []
                },
                {
                  "id": "DatePicker_zz7jvi7fvb",
                  "parentId": "SearchForm_24anob0x87",
                  "type": "DatePicker",
                  "name": "日期",
                  "elements": []
                }
              ]
            },
            {
              "id": "ChartPro_4pnofa3gw7",
              "type": "ChartPro",
              "name": "业务图表_copy",
              "parentId": "Tab_dqg2ekku31",
              "elements": []
            },
            {
              "id": "TablePro_k8m3x1n9p2",
              "type": "TablePro",
              "name": "业务表格",
              "elements": [],
              "parentId": "Tab_dqg2ekku31"
            }
          ]
        },
        {
          "id": "Tab_ao8ecqb9vw",
          "parentId": "Tabs_49lp968s21",
          "type": "Tab",
          "name": "子标签",
          "elements": [
            {
              "id": "ChartPro_1muuorngkc",
              "parentId": "Tab_ao8ecqb9vw",
              "type": "ChartPro",
              "name": "业务图表",
              "elements": []
            }
          ]
        }
      ]
    }
  ],
  "elementsMap": {
    "Div_8dooz702h5": {
      "type": "Div",
      "name": "Div容器",
      "id": "Div_8dooz702h5",
      "config": {
        "props": {},
        "style": {
          "padding": "0px",
          "display": "flex",
          "flexWrap": "wrap"
        },
        "events": [],
        "api": {},
        "source": "",
        "scopeCss": "/* 请在此处添加样式*/\n.Div_8dooz702h5 {\n\n}",
        "scopeStyle": {
          "padding": "0px",
          "display": "flex",
          "flexWrap": "wrap"
        }
      },
      "events": [],
      "methods": [],
      "elements": [
        {
          "type": "PieChart",
          "name": "饼图",
          "parentId": "Div_8dooz702h5",
          "id": "PieChart_a7cc74j5ew",
          "config": {
            "props": {
              "title": "饼图",
              "innerRadius": 38,
              "height": "300px",
              "legendPosition": "bottom",
              "showLabel": true,
              "data": [
                {
                  "name": "A",
                  "value": 40
                },
                {
                  "name": "B",
                  "value": 35
                },
                {
                  "name": "C",
                  "value": 25
                }
              ]
            },
            "style": {
              "width": "50%",
              "padding": "0px"
            },
            "scopeCss": "/* 请在此处添加样式*/\n.PieChart_a7cc74j5ew {\n\n}",
            "scopeStyle": {
              "width": "50%",
              "padding": "0px"
            }
          },
          "methods": [],
          "api": {},
          "elements": [
            {
              "type": "PieChart",
              "name": "饼图",
              "parentId": "Div_8dooz702h5",
              "id": "PieChart_4a9gqqexth",
              "config": {
                "props": {
                  "title": "饼图",
                  "innerRadius": 0,
                  "height": "300px",
                  "legendPosition": "bottom",
                  "showLabel": true,
                  "data": [
                    {
                      "name": "A",
                      "value": 40
                    },
                    {
                      "name": "B",
                      "value": 35
                    },
                    {
                      "name": "C",
                      "value": 25
                    }
                  ]
                },
                "style": {},
                "scopeCss": "/* 请在此处添加样式*/\n.PieChart_4a9gqqexth {\n\n}",
                "scopeStyle": {}
              },
              "methods": [],
              "api": {},
              "elements": []
            },
            {
              "type": "ColumnChart",
              "name": "柱状图",
              "parentId": "Div_8dooz702h5",
              "id": "ColumnChart_cu3uoiwjk6",
              "config": {
                "props": {
                  "title": "柱状图",
                  "height": "300px",
                  "stack": false,
                  "legendPosition": "top",
                  "xAxis": [
                    "Mon",
                    "Tue",
                    "Wed",
                    "Thu",
                    "Fri"
                  ],
                  "series": [
                    {
                      "name": "销量",
                      "data": [
                        120,
                        200,
                        150,
                        80,
                        70
                      ]
                    },
                    {
                      "name": "系列2",
                      "data": [
                        20,
                        3,
                        5,
                        6
                      ]
                    }
                  ]
                },
                "style": {
                  "width": "50%"
                },
                "scopeCss": "/* 请在此处添加样式*/\n.ColumnChart_cu3uoiwjk6 {\n\n}",
                "scopeStyle": {
                  "width": "50%"
                }
              },
              "methods": [],
              "api": {},
              "elements": []
            },
            {
              "type": "LineChart",
              "name": "折线图",
              "parentId": "Div_8dooz702h5",
              "id": "LineChart_eex9kkehvr",
              "config": {
                "props": {
                  "title": "折线图",
                  "height": "300px",
                  "smooth": true,
                  "areaFill": false,
                  "legendPosition": "top",
                  "xAxis": [
                    "Mon",
                    "Tue",
                    "Wed",
                    "Thu",
                    "Fri"
                  ],
                  "series": [
                    {
                      "name": "销量",
                      "data": [
                        120,
                        200,
                        150,
                        80,
                        70
                      ]
                    },
                    {
                      "name": "系列2",
                      "data": [
                        10,
                        30,
                        40,
                        5,
                        10,
                        30,
                        44,
                        0
                      ]
                    }
                  ]
                },
                "style": {
                  "width": "50%",
                  "padding": "0px"
                },
                "scopeCss": "/* 请在此处添加样式*/\n.LineChart_eex9kkehvr {\n\n}",
                "scopeStyle": {
                  "width": "50%",
                  "padding": "0px"
                }
              },
              "methods": [],
              "api": {},
              "elements": []
            }
          ]
        },
        {
          "type": "TinyLine",
          "name": "迷你折线图",
          "parentId": "Div_8dooz702h5",
          "id": "TinyLine_59vt24cwcx",
          "config": {
            "props": {
              "height": "100px",
              "color": "#409eff",
              "smooth": true,
              "areaFill": false,
              "data": [
                10,
                20,
                30,
                40,
                50,
                30,
                70
              ]
            },
            "style": {
              "width": "50%",
              "display": "flex",
              "flexDirection": "row",
              "justifyContent": "center",
              "alignItems": "center"
            },
            "scopeCss": "/* 请在此处添加样式*/\n.TinyLine_59vt24cwcx {\n\n}",
            "scopeStyle": {
              "width": "50%",
              "display": "flex",
              "flexDirection": "row",
              "justifyContent": "center",
              "alignItems": "center"
            }
          },
          "methods": [],
          "api": {},
          "elements": []
        }
      ],
      "parentId": "Tab_er59ysmfj4"
    },
    "Tabs_49lp968s21": {
      "type": "Tabs",
      "name": "标签页",
      "id": "Tabs_49lp968s21",
      "config": {
        "props": {
          "type": "",
          "size": "middle",
          "tabPosition": "top",
          "defaultActiveKey": "active1",
          "centered": false,
          "hideAdd": true,
          "destroyInactiveTabPane": false,
          "items": [
            {
              "id": "Tab_er59ysmfj4",
              "name": "active1",
              "label": "Tab1"
            },
            {
              "id": "Tab_dqg2ekku31",
              "name": "active2",
              "label": "Tab2"
            },
            {
              "id": "Tab_ao8ecqb9vw",
              "name": "active3",
              "label": "Tab3"
            }
          ],
          "stretch": false,
          "addable": false,
          "closable": false
        },
        "style": {
          "padding": "0px 20px 20px 20px",
          "backgroundColor": "#ffffff",
          "margin": "0px"
        },
        "events": [],
        "scopeCss": "/* 请在此处添加样式*/\n.Tabs_49lp968s21 {\n\n}",
        "scopeStyle": {
          "padding": "0px 20px 20px 20px",
          "backgroundColor": "#ffffff",
          "margin": "0px"
        }
      },
      "events": [
        {
          "value": "onTabClick",
          "name": "点击事件"
        },
        {
          "value": "onChange",
          "name": "切换事件"
        }
      ],
      "methods": [],
      "elements": [
        {
          "type": "Tab",
          "name": "子标签",
          "parentId": "Tabs_49lp968s21",
          "id": "Tab_ao8ecqb9vw",
          "config": {
            "props": {
              "label": "Tab3",
              "name": "active3",
              "disabled": false,
              "closable": false,
              "lazy": false
            }
          },
          "methods": [],
          "api": {},
          "elements": [
            {
              "type": "ChartPro",
              "name": "业务图表",
              "parentId": "Tab_ao8ecqb9vw",
              "id": "ChartPro_1muuorngkc",
              "config": {
                "props": {
                  "height": "600px",
                  "showZoom": true,
                  "showTooltip": true,
                  "showMark": false,
                  "xAxis": "1月, 2月, 3月, 4月, 5月",
                  "grids": [
                    {
                      "title": "销售额与增长率",
                      "unit": [
                        "万元",
                        "%"
                      ],
                      "series": [
                        {
                          "name": "销售额",
                          "type": "bar",
                          "data": [
                            120,
                            200,
                            150,
                            80,
                            70
                          ],
                          "yAxis": "left",
                          "stack": ""
                        },
                        {
                          "name": "增长率",
                          "type": "line",
                          "data": [
                            12,
                            18,
                            15,
                            9,
                            7
                          ],
                          "yAxis": "right",
                          "stack": ""
                        }
                      ]
                    },
                    {
                      "title": "销售额与增长率",
                      "unit": [
                        "1",
                        "2"
                      ],
                      "series": [
                        {
                          "name": "系列1",
                          "type": "bar",
                          "data": [
                            12,
                            18,
                            15,
                            9,
                            7
                          ],
                          "yAxis": "left",
                          "stack": "",
                          "color": "#0f32cb"
                        }
                      ]
                    }
                  ]
                },
                "style": {
                  "padding": "0px 0px 0px 0px"
                },
                "scopeCss": "/* 请在此处添加样式*/\n.ChartPro_1muuorngkc {\n\n}",
                "scopeStyle": {
                  "padding": "0px 0px 0px 0px"
                }
              },
              "methods": [],
              "api": {},
              "elements": []
            }
          ]
        }
      ]
    },
    "Tab_er59ysmfj4": {
      "id": "Tab_er59ysmfj4",
      "name": "子标签",
      "type": "Tab",
      "parentId": "Tabs_49lp968s21",
      "config": {
        "props": {
          "name": "active1",
          "label": "Tab1",
          "icon": "",
          "closable": false,
          "forceRender": false,
          "disabled": false,
          "destroyInactiveTabPane": false
        },
        "style": {},
        "events": []
      },
      "events": [],
      "methods": []
    },
    "Tab_dqg2ekku31": {
      "type": "Tab",
      "name": "子页签",
      "parentId": "Tabs_49lp968s21",
      "id": "Tab_dqg2ekku31",
      "config": {
        "props": {
          "name": "active2",
          "label": "Tab2",
          "icon": "",
          "closable": false,
          "forceRender": false,
          "disabled": false,
          "destroyInactiveTabPane": false,
          "activeKey": "Tab2",
          "id": "Tab_dqg2ekku31"
        },
        "style": {},
        "events": []
      },
      "events": [],
      "methods": []
    },
    "TablePro_k8m3x1n9p2": {
      "type": "TablePro",
      "name": "业务表格",
      "id": "TablePro_k8m3x1n9p2",
      "config": {
        "props": {
          "border": true,
          "stripe": true,
          "showHeader": true,
          "size": "medium",
          "showPagination": true,
          "pageSize": 10,
          "pagerAlign": "right",
          "emptyText": "暂无数据",
          "rowKey": "id",
          "columns": [
            {
              "field": "id",
              "title": "ID",
              "width": 80,
              "align": "center",
              "visible": true,
              "sortable": false
            },
            {
              "field": "name",
              "title": "姓名",
              "width": 120,
              "align": "center",
              "visible": true,
              "sortable": false
            },
            {
              "field": "age",
              "title": "年龄",
              "width": 80,
              "align": "center",
              "visible": true,
              "sortable": true
            },
            {
              "field": "email",
              "title": "邮箱",
              "width": 220,
              "align": "left",
              "visible": true,
              "sortable": false
            },
            {
              "field": "city",
              "title": "城市",
              "width": 120,
              "align": "center",
              "visible": true,
              "sortable": false
            },
            {
              "field": "role",
              "title": "角色",
              "width": 120,
              "align": "center",
              "visible": true,
              "sortable": false
            },
            {
              "field": "status",
              "title": "状态",
              "width": 100,
              "align": "center",
              "visible": true,
              "sortable": false
            },
            {
              "field": "createdAt",
              "title": "创建时间",
              "width": 180,
              "align": "center",
              "visible": true,
              "sortable": true
            },
            {
              "field": "remark",
              "title": "备注",
              "align": "center",
              "sortable": false,
              "visible": true,
              "fixed": "",
              "type": ""
            }
          ],
          "data": [
            {
              "id": 1,
              "name": "张三",
              "age": 28,
              "email": "zhangsan@example.com",
              "city": "北京",
              "role": "前端开发",
              "status": "在职",
              "createdAt": "2024-01-15"
            },
            {
              "id": 2,
              "name": "李四",
              "age": 32,
              "email": "lisi@example.com",
              "city": "上海",
              "role": "后端开发",
              "status": "在职",
              "createdAt": "2023-06-20"
            },
            {
              "id": 3,
              "name": "王五",
              "age": 25,
              "email": "wangwu@example.com",
              "city": "深圳",
              "role": "产品经理",
              "status": "在职",
              "createdAt": "2024-03-10"
            },
            {
              "id": 4,
              "name": "赵六",
              "age": 30,
              "email": "zhaoliu@example.com",
              "city": "杭州",
              "role": "UI设计师",
              "status": "在职",
              "createdAt": "2023-09-01"
            },
            {
              "id": 5,
              "name": "孙七",
              "age": 27,
              "email": "sunqi@example.com",
              "city": "广州",
              "role": "测试工程师",
              "status": "离职",
              "createdAt": "2022-12-05"
            },
            {
              "id": 6,
              "name": "周八",
              "age": 35,
              "email": "zhouba@example.com",
              "city": "成都",
              "role": "架构师",
              "status": "在职",
              "createdAt": "2021-08-18"
            },
            {
              "id": 7,
              "name": "吴九",
              "age": 29,
              "email": "wujiu@example.com",
              "city": "武汉",
              "role": "前端开发",
              "status": "在职",
              "createdAt": "2023-11-22"
            },
            {
              "id": 8,
              "name": "郑十",
              "age": 31,
              "email": "zhengshi@example.com",
              "city": "南京",
              "role": "运维工程师",
              "status": "在职",
              "createdAt": "2022-05-14"
            },
            {
              "id": 9,
              "name": "钱十一",
              "age": 26,
              "email": "qianshiyi@example.com",
              "city": "西安",
              "role": "数据分析师",
              "status": "在职",
              "createdAt": "2024-02-28"
            },
            {
              "id": 10,
              "name": "陈十二",
              "age": 33,
              "email": "chenshier@example.com",
              "city": "长沙",
              "role": "项目经理",
              "status": "离职",
              "createdAt": "2021-10-30"
            },
            {
              "id": 11,
              "name": "刘十三",
              "age": 24,
              "email": "liushisan@example.com",
              "city": "重庆",
              "role": "前端开发",
              "status": "在职",
              "createdAt": "2024-06-01"
            },
            {
              "id": 12,
              "name": "黄十四",
              "age": 28,
              "email": "huangshisi@example.com",
              "city": "天津",
              "role": "后端开发",
              "status": "在职",
              "createdAt": "2023-04-17"
            },
            {
              "id": 13,
              "name": "林十五",
              "age": 34,
              "email": "linshiwu@example.com",
              "city": "苏州",
              "role": "技术总监",
              "status": "在职",
              "createdAt": "2020-07-12"
            },
            {
              "id": 14,
              "name": "何十六",
              "age": 27,
              "email": "heshiliu@example.com",
              "city": "郑州",
              "role": "产品经理",
              "status": "在职",
              "createdAt": "2023-08-25"
            },
            {
              "id": 15,
              "name": "罗十七",
              "age": 30,
              "email": "luoshiqi@example.com",
              "city": "青岛",
              "role": "设计师",
              "status": "离职",
              "createdAt": "2022-02-14"
            }
          ]
        },
        "style": {
          "padding": "0px 0px 0px 0px"
        },
        "scopeCss": "/* 请在此处添加样式*/\n.TablePro_k8m3x1n9p2 {\n\n}",
        "scopeStyle": {
          "padding": "0px 0px 0px 0px"
        },
        "events": [],
        "api": {},
        "source": ""
      },
      "events": [],
      "methods": [],
      "parentId": "Tab_dqg2ekku31",
      "elements": [
        {
          "type": "SearchForm",
          "name": "搜索表单",
          "parentId": "Tab_dqg2ekku31",
          "id": "SearchForm_24anob0x87",
          "config": {
            "props": {
              "searchText": "查询",
              "resetText": "重置",
              "size": "",
              "labelPosition": "right",
              "inline": true
            },
            "style": {
              "padding": "20px",
              "backgroundColor": "#fff",
              "borderRadius": "4px"
            }
          },
          "events": [
            {
              "value": "onSearch",
              "name": "查询事件"
            },
            {
              "value": "onReset",
              "name": "重置事件"
            }
          ],
          "methods": [],
          "api": {},
          "elements": [
            {
              "type": "Input",
              "name": "文本框",
              "parentId": "SearchForm_24anob0x87",
              "id": "Input_5dm3v02pr9",
              "config": {
                "props": {
                  "formItem": {
                    "label": "输入框",
                    "name": "Input_57i1zv"
                  },
                  "formWrap": {
                    "placeholder": "请输入",
                    "clearable": false,
                    "showPassword": false,
                    "readonly": false,
                    "disabled": false,
                    "showWordLimit": false,
                    "size": ""
                  }
                }
              },
              "methods": [],
              "api": {},
              "elements": []
            },
            {
              "type": "DatePicker",
              "name": "日期",
              "parentId": "SearchForm_24anob0x87",
              "id": "DatePicker_zz7jvi7fvb",
              "config": {
                "props": {
                  "formItem": {
                    "label": "日期",
                    "name": "DatePicker_9b8po2"
                  },
                  "formWrap": {
                    "placeholder": "选择日期",
                    "format": "YYYY-MM-DD",
                    "editable": true,
                    "clearable": true,
                    "readonly": false,
                    "disabled": false,
                    "size": ""
                  }
                }
              },
              "methods": [],
              "api": {},
              "elements": []
            }
          ]
        }
      ]
    },
    "PieChart_a7cc74j5ew": {
      "type": "PieChart",
      "name": "饼图",
      "parentId": "Div_8dooz702h5",
      "id": "PieChart_a7cc74j5ew",
      "config": {
        "props": {
          "title": "饼图",
          "innerRadius": 38,
          "height": "300px",
          "legendPosition": "bottom",
          "showLabel": true,
          "data": [
            {
              "name": "A",
              "value": 40
            },
            {
              "name": "B",
              "value": 35
            },
            {
              "name": "C",
              "value": 25
            }
          ]
        },
        "style": {
          "width": "50%",
          "padding": "0px"
        },
        "scopeCss": "/* 请在此处添加样式*/\n.PieChart_a7cc74j5ew {\n\n}",
        "scopeStyle": {
          "width": "50%",
          "padding": "0px"
        }
      },
      "methods": [],
      "api": {},
      "elements": [
        {
          "type": "PieChart",
          "name": "饼图",
          "parentId": "Div_8dooz702h5",
          "id": "PieChart_4a9gqqexth",
          "config": {
            "props": {
              "title": "饼图",
              "innerRadius": 0,
              "height": "300px",
              "legendPosition": "bottom",
              "showLabel": true,
              "data": [
                {
                  "name": "A",
                  "value": 40
                },
                {
                  "name": "B",
                  "value": 35
                },
                {
                  "name": "C",
                  "value": 25
                }
              ]
            },
            "style": {},
            "scopeCss": "/* 请在此处添加样式*/\n.PieChart_4a9gqqexth {\n\n}",
            "scopeStyle": {}
          },
          "methods": [],
          "api": {},
          "elements": []
        },
        {
          "type": "ColumnChart",
          "name": "柱状图",
          "parentId": "Div_8dooz702h5",
          "id": "ColumnChart_cu3uoiwjk6",
          "config": {
            "props": {
              "title": "柱状图",
              "height": "300px",
              "stack": false,
              "legendPosition": "top",
              "xAxis": [
                "Mon",
                "Tue",
                "Wed",
                "Thu",
                "Fri"
              ],
              "series": [
                {
                  "name": "销量",
                  "data": [
                    120,
                    200,
                    150,
                    80,
                    70
                  ]
                },
                {
                  "name": "系列2",
                  "data": [
                    20,
                    3,
                    5,
                    6
                  ]
                }
              ]
            },
            "style": {
              "width": "50%"
            },
            "scopeCss": "/* 请在此处添加样式*/\n.ColumnChart_cu3uoiwjk6 {\n\n}",
            "scopeStyle": {
              "width": "50%"
            }
          },
          "methods": [],
          "api": {},
          "elements": []
        },
        {
          "type": "LineChart",
          "name": "折线图",
          "parentId": "Div_8dooz702h5",
          "id": "LineChart_eex9kkehvr",
          "config": {
            "props": {
              "title": "折线图",
              "height": "300px",
              "smooth": true,
              "areaFill": false,
              "legendPosition": "top",
              "xAxis": [
                "Mon",
                "Tue",
                "Wed",
                "Thu",
                "Fri"
              ],
              "series": [
                {
                  "name": "销量",
                  "data": [
                    120,
                    200,
                    150,
                    80,
                    70
                  ]
                },
                {
                  "name": "系列2",
                  "data": [
                    10,
                    30,
                    40,
                    5,
                    10,
                    30,
                    44,
                    0
                  ]
                }
              ]
            },
            "style": {
              "width": "50%",
              "padding": "0px"
            },
            "scopeCss": "/* 请在此处添加样式*/\n.LineChart_eex9kkehvr {\n\n}",
            "scopeStyle": {
              "width": "50%",
              "padding": "0px"
            }
          },
          "methods": [],
          "api": {},
          "elements": []
        }
      ]
    },
    "ColumnChart_cu3uoiwjk6": {
      "type": "ColumnChart",
      "name": "柱状图",
      "parentId": "Div_8dooz702h5",
      "id": "ColumnChart_cu3uoiwjk6",
      "config": {
        "props": {
          "title": "柱状图",
          "height": "300px",
          "stack": false,
          "legendPosition": "top",
          "xAxis": [
            "Mon",
            "Tue",
            "Wed",
            "Thu",
            "Fri"
          ],
          "series": [
            {
              "name": "销量",
              "data": [
                120,
                200,
                150,
                80,
                70
              ]
            },
            {
              "name": "系列2",
              "data": [
                20,
                3,
                5,
                6
              ]
            }
          ]
        },
        "style": {
          "width": "50%"
        },
        "scopeCss": "/* 请在此处添加样式*/\n.ColumnChart_cu3uoiwjk6 {\n\n}",
        "scopeStyle": {
          "width": "50%"
        }
      },
      "methods": [],
      "api": {},
      "elements": []
    },
    "LineChart_eex9kkehvr": {
      "type": "LineChart",
      "name": "折线图",
      "parentId": "Div_8dooz702h5",
      "id": "LineChart_eex9kkehvr",
      "config": {
        "props": {
          "title": "折线图",
          "height": "300px",
          "smooth": true,
          "areaFill": false,
          "legendPosition": "top",
          "xAxis": [
            "Mon",
            "Tue",
            "Wed",
            "Thu",
            "Fri"
          ],
          "series": [
            {
              "name": "销量",
              "data": [
                120,
                200,
                150,
                80,
                70
              ]
            },
            {
              "name": "系列2",
              "data": [
                10,
                30,
                40,
                5,
                10,
                30,
                44,
                0
              ]
            }
          ]
        },
        "style": {
          "width": "50%",
          "padding": "0px"
        },
        "scopeCss": "/* 请在此处添加样式*/\n.LineChart_eex9kkehvr {\n\n}",
        "scopeStyle": {
          "width": "50%",
          "padding": "0px"
        }
      },
      "methods": [],
      "api": {},
      "elements": []
    },
    "TinyLine_59vt24cwcx": {
      "type": "TinyLine",
      "name": "迷你折线图",
      "parentId": "Div_8dooz702h5",
      "id": "TinyLine_59vt24cwcx",
      "config": {
        "props": {
          "height": "100%",
          "color": "#409eff",
          "smooth": true,
          "areaFill": false,
          "data": [
            10,
            20,
            30,
            40,
            50,
            30,
            70
          ]
        },
        "style": {
          "width": "50%",
          "display": "",
          "flexDirection": "row",
          "justifyContent": "center",
          "alignItems": "center",
          "padding": "0px"
        },
        "scopeCss": "/* 请在此处添加样式*/\n.TinyLine_59vt24cwcx {\n\n}",
        "scopeStyle": {
          "width": "50%",
          "display": "",
          "flexDirection": "row",
          "justifyContent": "center",
          "alignItems": "center",
          "padding": "0px"
        }
      },
      "methods": [],
      "api": {},
      "elements": []
    },
    "SearchForm_24anob0x87": {
      "type": "SearchForm",
      "name": "搜索表单",
      "parentId": "Tab_dqg2ekku31",
      "id": "SearchForm_24anob0x87",
      "config": {
        "props": {
          "searchText": "查询",
          "resetText": "重置",
          "size": "",
          "labelPosition": "right",
          "inline": true
        },
        "style": {
          "padding": "20px 20px 10px 20px"
        },
        "scopeCss": "/* 请在此处添加样式*/\n.SearchForm_24anob0x87 {\n\n}",
        "scopeStyle": {
          "padding": "20px 20px 10px 20px"
        }
      },
      "events": [
        {
          "value": "onSearch",
          "name": "查询事件"
        },
        {
          "value": "onReset",
          "name": "重置事件"
        }
      ],
      "methods": [],
      "api": {},
      "elements": [
        {
          "type": "Input",
          "name": "文本框",
          "parentId": "SearchForm_24anob0x87",
          "id": "Input_5dm3v02pr9",
          "config": {
            "props": {
              "formItem": {
                "label": "输入框",
                "name": "Input_57i1zv"
              },
              "formWrap": {
                "placeholder": "请输入",
                "clearable": false,
                "showPassword": false,
                "readonly": false,
                "disabled": false,
                "showWordLimit": false,
                "size": ""
              }
            }
          },
          "methods": [],
          "api": {},
          "elements": []
        },
        {
          "type": "DatePicker",
          "name": "日期",
          "parentId": "SearchForm_24anob0x87",
          "id": "DatePicker_zz7jvi7fvb",
          "config": {
            "props": {
              "formItem": {
                "label": "日期",
                "name": "DatePicker_9b8po2"
              },
              "formWrap": {
                "placeholder": "选择日期",
                "format": "YYYY-MM-DD",
                "editable": true,
                "clearable": true,
                "readonly": false,
                "disabled": false,
                "size": ""
              }
            }
          },
          "methods": [],
          "api": {},
          "elements": []
        }
      ]
    },
    "Input_5dm3v02pr9": {
      "type": "Input",
      "name": "文本框",
      "parentId": "SearchForm_24anob0x87",
      "id": "Input_5dm3v02pr9",
      "config": {
        "props": {
          "formItem": {
            "label": "输入框",
            "name": "Input_57i1zv"
          },
          "formWrap": {
            "placeholder": "请输入",
            "clearable": false,
            "showPassword": false,
            "readonly": false,
            "disabled": false,
            "showWordLimit": false,
            "size": ""
          }
        },
        "scopeCss": "/* 请在此处添加样式*/\n.Input_5dm3v02pr9 {\n\n}",
        "scopeStyle": {
          "padding": "0px 0px 0px 0px"
        },
        "style": {
          "padding": "0px 0px 0px 0px"
        }
      },
      "methods": [],
      "api": {},
      "elements": []
    },
    "DatePicker_zz7jvi7fvb": {
      "type": "DatePicker",
      "name": "日期",
      "parentId": "SearchForm_24anob0x87",
      "id": "DatePicker_zz7jvi7fvb",
      "config": {
        "props": {
          "formItem": {
            "label": "日期",
            "name": "DatePicker_9b8po2"
          },
          "formWrap": {
            "placeholder": "选择日期",
            "format": "YYYY-MM-DD",
            "editable": true,
            "clearable": true,
            "readonly": false,
            "disabled": false,
            "size": ""
          }
        }
      },
      "methods": [],
      "api": {},
      "elements": []
    },
    "Tab_ao8ecqb9vw": {
      "type": "Tab",
      "name": "子标签",
      "parentId": "Tabs_49lp968s21",
      "id": "Tab_ao8ecqb9vw",
      "config": {
        "props": {
          "label": "Tab3",
          "name": "active3",
          "disabled": false,
          "closable": false,
          "lazy": false
        }
      },
      "methods": [],
      "api": {},
      "elements": [
        {
          "type": "ChartPro",
          "name": "业务图表",
          "parentId": "Tab_ao8ecqb9vw",
          "id": "ChartPro_1muuorngkc",
          "config": {
            "props": {
              "height": "600px",
              "showZoom": true,
              "showTooltip": true,
              "showMark": false,
              "xAxis": "1月, 2月, 3月, 4月, 5月",
              "grids": [
                {
                  "title": "销售额与增长率",
                  "unit": [
                    "万元",
                    "%"
                  ],
                  "series": [
                    {
                      "name": "销售额",
                      "type": "bar",
                      "data": [
                        120,
                        200,
                        150,
                        80,
                        70
                      ],
                      "yAxis": "left",
                      "stack": ""
                    },
                    {
                      "name": "增长率",
                      "type": "line",
                      "data": [
                        12,
                        18,
                        15,
                        9,
                        7
                      ],
                      "yAxis": "right",
                      "stack": ""
                    }
                  ]
                },
                {
                  "title": "销售额与增长率",
                  "unit": [
                    "1",
                    "2"
                  ],
                  "series": [
                    {
                      "name": "系列1",
                      "type": "bar",
                      "data": [
                        12,
                        18,
                        15,
                        9,
                        7
                      ],
                      "yAxis": "left",
                      "stack": "",
                      "color": "#0f32cb"
                    }
                  ]
                }
              ]
            },
            "style": {
              "padding": "0px 0px 0px 0px"
            },
            "scopeCss": "/* 请在此处添加样式*/\n.ChartPro_1muuorngkc {\n\n}",
            "scopeStyle": {
              "padding": "0px 0px 0px 0px"
            }
          },
          "methods": [],
          "api": {},
          "elements": []
        }
      ]
    },
    "ChartPro_1muuorngkc": {
      "type": "ChartPro",
      "name": "业务图表",
      "parentId": "Tab_ao8ecqb9vw",
      "id": "ChartPro_1muuorngkc",
      "config": {
        "props": {
          "height": "600px",
          "showZoom": true,
          "showTooltip": true,
          "showMark": false,
          "xAxis": "1月, 2月, 3月, 4月, 5月",
          "grids": [
            {
              "title": "销售额与增长率",
              "unit": [
                "万元",
                "%"
              ],
              "series": [
                {
                  "name": "销售额",
                  "type": "bar",
                  "data": [
                    120,
                    200,
                    150,
                    80,
                    70
                  ],
                  "yAxis": "left",
                  "stack": ""
                },
                {
                  "name": "增长率",
                  "type": "line",
                  "data": [
                    12,
                    18,
                    15,
                    9,
                    7
                  ],
                  "yAxis": "right",
                  "stack": ""
                }
              ]
            },
            {
              "title": "销售额与增长率",
              "unit": [
                "1",
                "2"
              ],
              "series": [
                {
                  "name": "系列1",
                  "type": "bar",
                  "data": [
                    12,
                    18,
                    15,
                    9,
                    7
                  ],
                  "yAxis": "left",
                  "stack": "",
                  "color": "#0f32cb"
                }
              ]
            }
          ]
        },
        "style": {
          "padding": "0px 0px 0px 0px"
        },
        "scopeCss": "/* 请在此处添加样式*/\n.ChartPro_1muuorngkc {\n\n}",
        "scopeStyle": {
          "padding": "0px 0px 0px 0px"
        }
      },
      "methods": [],
      "api": {},
      "elements": []
    },
    "ChartPro_4pnofa3gw7": {
      "type": "ChartPro",
      "name": "业务图表_copy",
      "parentId": "Tab_dqg2ekku31",
      "id": "ChartPro_4pnofa3gw7",
      "config": {
        "props": {
          "height": "600px",
          "showZoom": true,
          "showTooltip": true,
          "showMark": false,
          "xAxis": "1月, 2月, 3月, 4月, 5月",
          "grids": [
            {
              "title": "销售额与增长率",
              "unit": [
                "万元",
                "%"
              ],
              "series": [
                {
                  "name": "销售额",
                  "type": "bar",
                  "data": [
                    120,
                    200,
                    150,
                    80,
                    70
                  ],
                  "yAxis": "left",
                  "stack": ""
                },
                {
                  "name": "增长率",
                  "type": "line",
                  "data": [
                    12,
                    18,
                    15,
                    9,
                    7
                  ],
                  "yAxis": "right",
                  "stack": ""
                }
              ]
            },
            {
              "title": "销售额与增长率",
              "unit": [
                "1",
                "2"
              ],
              "series": [
                {
                  "name": "系列1",
                  "type": "bar",
                  "data": [
                    12,
                    18,
                    15,
                    9,
                    7
                  ],
                  "yAxis": "left",
                  "stack": "",
                  "color": "#0f32cb"
                }
              ]
            }
          ]
        },
        "style": {
          "padding": "0px 0px 0px 0px"
        },
        "scopeCss": "/* 请在此处添加样式*/\n.ChartPro_1muuorngkc {\n\n}",
        "scopeStyle": {
          "padding": "0px 0px 0px 0px"
        }
      },
      "methods": [],
      "api": {},
      "elements": []
    }
  }
};

export default pageData;
