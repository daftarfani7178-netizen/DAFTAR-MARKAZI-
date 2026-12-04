using System;
using System.Collections.Generic;
using System.Drawing;
using System.Windows.Forms;

namespace AttributeMakerApp.UI
{
    public class ListoferForm : Form
    {
        public ListoferForm(List<string[]> rows)
        {
            Text = "لیستوفر — Attribute Maker";
            RightToLeft = RightToLeft.Yes;
            RightToLeftLayout = true;
            Font = Theme.F(9f);
            ClientSize = new Size(820, 480);
            StartPosition = FormStartPosition.CenterParent;
            MinimizeBox = false;

            var dgv = new DataGridView
            {
                Dock = DockStyle.Fill,
                ReadOnly = true,
                AllowUserToAddRows = false,
                RightToLeft = RightToLeft.Yes,
                AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
                SelectionMode = DataGridViewSelectionMode.FullRowSelect
            };
            dgv.Columns.Add("a", "پوز");
            dgv.Columns.Add("b", "قطر");
            dgv.Columns.Add("c", "طول");
            dgv.Columns.Add("d", "شکل");
            dgv.Columns.Add("e", "تعداد");

            foreach (var r in rows) dgv.Rows.Add(r[0], r[1], r[2], r[3], r[4]);

            var foot = new Label
            {
                Dock = DockStyle.Bottom,
                Height = 26,
                Text = rows.Count + " ردیف",
                TextAlign = ContentAlignment.MiddleRight,
                ForeColor = Color.DimGray
            };

            Controls.Add(dgv);
            Controls.Add(foot);
        }
    }
}
