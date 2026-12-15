import { Component, inject, OnInit, signal } from '@angular/core';

import { BaseComponent } from '../../../../../../common-ui/base/base.component';
import { MatCardModule } from '@angular/material/card';
import {
  ApexChart,
  ApexNonAxisChartSeries,
  ApexTitleSubtitle,
  NgApexchartsModule,
} from 'ng-apexcharts';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DashboardService } from '../../../../../../common-ui/services/dashboard.service';

export type ChartOptions = {
  series: ApexNonAxisChartSeries;
  labels: string[];
  chart: ApexChart;
  title: ApexTitleSubtitle;
};

@Component({
  selector: 'app-login-records-by-country-widget',
  imports: [MatCardModule, NgApexchartsModule],
  templateUrl: './login-records-by-country-widget.component.html',
  styleUrl: './login-records-by-country-widget.component.scss',
})
export class LoginRecordsByCountryWidgetComponent
  extends BaseComponent
  implements OnInit
{
  /** A signal, so the view re-renders when the response arrives, however change detection is triggered. */
  public readonly chartOptions = signal<Partial<ChartOptions> | null>(null);

  private readonly dashboardService = inject(DashboardService);

  private readonly snackBar = inject(MatSnackBar);

  ngOnInit() {
    this.load();
  }

  load() {
    this.dataLoaded.set(false);
    this.dashboardService.getLoginRecordsByCountry().subscribe({
      next: (data) => {
        this.chartOptions.set({
          chart: {
            id: 'countries-chart',
            type: 'donut',
            foreColor: 'white',
          },
          title: {
            text: 'Logins This Week',
          },
          series: data.map((item) => item.count),
          labels: data.map((item) => item.label?.substring(0, 20) || 'Unknown'),
        });

        this.dataLoaded.set(true);
      },
      error: (error) => {
        console.error(error);
        this.dataLoaded.set(true);
        this.snackBar.open(this.extractErrorMessage(error), 'Dismiss', {
          duration: 3000,
        });
      },
    });
  }
}
