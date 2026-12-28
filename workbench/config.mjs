export const config={
  "slug": "windowjoin",
  "fields": [
    {
      "id": "doc",
      "label": "History and events",
      "value": "{\n  \"history\": [\n    {\"group\":\"A\",\"time\":12,\"value\":8},\n    {\"group\":\"A\",\"time\":4,\"value\":3},\n    {\"group\":\"B\",\"time\":10,\"value\":7}\n  ],\n  \"events\": [{\"group\":\"A\",\"time\":7},{\"group\":\"B\",\"time\":10},{\"group\":\"A\",\"time\":9},{\"group\":\"C\",\"time\":5}]\n}",
      "kind": "text",
      "rows": 9
    },
    {
      "id": "direction",
      "label": "Direction",
      "value": "backward",
      "kind": "select",
      "options": [
        [
          "backward",
          "Backward"
        ],
        [
          "nearest",
          "Nearest"
        ],
        [
          "forward",
          "Forward"
        ]
      ]
    },
    {
      "id": "tolerance",
      "label": "Maximum distance in ticks",
      "value": 3,
      "kind": "number",
      "min": 0,
      "max": 9007199254740991,
      "step": 1
    },
    {
      "id": "exact",
      "label": "Exact matches",
      "value": "allow",
      "kind": "select",
      "options": [
        [
          "allow",
          "Allow"
        ],
        [
          "exclude",
          "Exclude"
        ]
      ]
    }
  ]
}
